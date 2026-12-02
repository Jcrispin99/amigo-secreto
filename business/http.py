"""The edge of the API: JSON comes in once, and every known error leaves as a readable message."""
import json
from functools import wraps
from django.core.exceptions import ObjectDoesNotExist, PermissionDenied, ValidationError
from django.db import IntegrityError
from django.http import JsonResponse
from django.utils.translation import gettext_lazy as _


def require(condition, message):
    if not condition:
        raise ValidationError(message)


def ok(data=None, status=200):
    return JsonResponse(data or {}, status=status)


def refused(message, status=400):
    return JsonResponse({"error": message}, status=status)


def csrf_failure(request, reason=""):
    return refused(_("La sesión necesita actualizarse. Recarga la página e inténtalo otra vez."), 403)


class SignedOut(Exception):
    """The request needs someone who has entered."""


def parse_body(request):
    body = request.POST.get("payload") if request.content_type == "multipart/form-data" else request.body
    try:
        data = json.loads(body or b"{}")
        json.dumps(data, ensure_ascii=False).encode()  # half characters cannot be stored
    except ValueError:
        data = None
    require(isinstance(data, dict), _("La solicitud no es válida."))
    return data


def handle(view, request):
    try:
        return view(request, parse_body(request) if request.method == "POST" else request.GET.dict())
    except ValidationError as error:
        return refused(" ".join(error.messages))
    except SignedOut:
        return refused(_("Ingresa para continuar."), 401)
    except PermissionDenied as error:
        return refused(str(error), 403)
    except ObjectDoesNotExist:
        return refused(_("No se encontró lo que buscas. Actualiza la página."), 404)
    except IntegrityError:
        return refused(_("Ese registro ya existe. Actualiza la página."), 409)


def endpoint(method="POST"):
    def decorate(view):
        @wraps(view)
        def wrapped(request):
            if request.method != method:
                return refused(_("Método no permitido."), 405)
            return handle(view, request)
        return wrapped
    return decorate
