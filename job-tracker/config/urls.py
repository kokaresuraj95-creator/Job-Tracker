"""
URL configuration for config project.

The `urlpatterns` list routes URLs to views. For more information please see:
    https://docs.djangoproject.com/en/6.1/topics/http/urls/
Examples:
Function views
    1. Add an import:  from my_app import views
    2. Add a URL to urlpatterns:  path('', views.home, name='home')
Class-based views
    1. Add an import:  from other_app import views
    2. Add a URL to urlpatterns:  path('', Home.as_view(), name='home')
"""
from django.contrib import admin
from django.urls import path, include

from accounts.views import RegisterView, LoginView, LogoutView, MeView
from jobs.views import (
    GoogleCalendarStatusView,
    GoogleCalendarConnectView,
    GoogleCalendarCallbackView,
    GoogleCalendarDisconnectView,
    InterviewListCreateView,
    InterviewDetailView,
    InterviewSyncView,
    InterviewRemindersView,
)


urlpatterns = [
    path("admin/", admin.site.urls),

    path("register/", RegisterView.as_view(), name="register"),
    path("login/", LoginView.as_view(), name="login"),
    path("logout/", LogoutView.as_view(), name="logout"),
    path("me/", MeView.as_view(), name="me"),

    path("jobs/", include("jobs.urls")),

    path("calendar/google/status/", GoogleCalendarStatusView.as_view(), name="google-calendar-status"),
    path("calendar/google/connect/", GoogleCalendarConnectView.as_view(), name="google-calendar-connect"),
    path("calendar/google/callback/", GoogleCalendarCallbackView.as_view(), name="google-calendar-callback"),
    path("calendar/google/disconnect/", GoogleCalendarDisconnectView.as_view(), name="google-calendar-disconnect"),
    path("calendar/interviews/", InterviewListCreateView.as_view(), name="interview-list-create"),
    path("calendar/interviews/<int:pk>/", InterviewDetailView.as_view(), name="interview-detail"),
    path("calendar/interviews/<int:pk>/sync/", InterviewSyncView.as_view(), name="interview-sync"),
    path("calendar/reminders/", InterviewRemindersView.as_view(), name="interview-reminders"),
]
