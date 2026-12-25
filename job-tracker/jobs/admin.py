from django.contrib import admin
from .models import Job, Interview, GoogleCalendarConnection

admin.site.register(Job)
admin.site.register(Interview)
admin.site.register(GoogleCalendarConnection)
