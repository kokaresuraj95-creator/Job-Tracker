from rest_framework import serializers
from .models import Job, Interview


class JobSerializer(serializers.ModelSerializer):

    class Meta:
        model = Job
        fields = [
            "id",
            "company",
            "job_title",
            "location",
            "job_url",
            "status",
            "applied_date",
            "salary",
            "notes",
            "interview_date",
        ]
        extra_kwargs = {
            "salary": {"required": False, "allow_blank": True},
            "notes": {"required": False, "allow_blank": True},
            "interview_date": {"required": False, "allow_null": True},
        }


class InterviewSerializer(serializers.ModelSerializer):

    class Meta:
        model = Interview
        fields = [
            "id",
            "job",
            "company",
            "job_title",
            "interview_date",
            "interview_time",
            "duration_minutes",
            "details",
            "reminder_minutes",
            "google_event_id",
            "google_event_link",
            "created_at",
        ]
        read_only_fields = [
            "id",
            "google_event_id",
            "google_event_link",
            "created_at",
        ]

    def validate_duration_minutes(self, value):
        if value < 5 or value > 480:
            raise serializers.ValidationError(
                "Duration must be between 5 and 480 minutes."
            )
        return value

    def validate_reminder_minutes(self, value):
        if value < 0 or value > 10080:
            raise serializers.ValidationError(
                "Reminder must be between 0 and 10080 minutes."
            )
        return value
