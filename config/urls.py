from django.urls import include, path

urlpatterns = [path("api/", include("business.urls")), path("api/", include("exchange.urls"))]
