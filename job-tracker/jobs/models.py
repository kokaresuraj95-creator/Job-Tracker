from django.db import models
from django.contrib.auth.models import User


class Job(models.Model):
    user = models.ForeignKey(User, on_delete=models.CASCADE)

    company = models.CharField(max_length=100)
    job_title = models.CharField(max_length=100)
    location = models.CharField(max_length=100)
    job_url = models.URLField()
    status = models.CharField(max_length=50, default="Applied")
    applied_date = models.DateField()
    salary = models.CharField(max_length=100, blank=True, default="")
    notes = models.TextField(blank=True, default="")
    interview_date = models.DateField(null=True, blank=True)

    def __str__(self):
        return self.job_title


class GoogleCalendarConnection(models.Model):
    user = models.OneToOneField(
        User,
        on_delete=models.CASCADE,
        related_name="google_calendar_connection",
    )
    google_email = models.EmailField(blank=True, default="")
    access_token = models.TextField()
    refresh_token = models.TextField(blank=True, default="")
    token_expiry = models.DateTimeField(null=True, blank=True)
    updated_at = models.DateTimeField(auto_now=True)

    def __str__(self):
        return f"{self.user.username} ({self.google_email or 'Google Calendar'})"


class Interview(models.Model):
    user = models.ForeignKey(
        User,
        on_delete=models.CASCADE,
        related_name="interviews",
    )
    job = models.ForeignKey(
        Job,
        on_delete=models.SET_NULL,
        null=True,
        blank=True,
        related_name="interviews",
    )
    company = models.CharField(max_length=120)
    job_title = models.CharField(max_length=120, blank=True, default="")
    interview_date = models.DateField()
    interview_time = models.TimeField()
    duration_minutes = models.PositiveIntegerField(default=60)
    details = models.TextField(blank=True, default="")
    reminder_minutes = models.PositiveIntegerField(default=30)
    google_event_id = models.CharField(max_length=255, blank=True, default="")
    google_event_link = models.URLField(max_length=500, blank=True, default="")
    created_at = models.DateTimeField(auto_now_add=True)

    class Meta:
        ordering = ["interview_date", "interview_time"]

    def __str__(self):
        return f"{self.company} - {self.interview_date} {self.interview_time}"
