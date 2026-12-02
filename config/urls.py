from django.urls import include, path, re_path
from django.views.generic import TemplateView

page = TemplateView.as_view(template_name="index.html")
urlpatterns = [
    path("api/", include("business.urls")), path("api/", include("exchange.urls")),
    re_path(r"^(i/[\w-]+|pago/[\w-]+)?$", page),
]
