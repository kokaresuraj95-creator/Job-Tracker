from datetime import datetime, timedelta
from urllib.parse import urlencode
from zoneinfo import ZoneInfo
import logging
import secrets

import requests
from django.conf import settings
from django.contrib.auth.models import User
from django.http import HttpResponseRedirect
from django.utils import timezone
from django.utils.decorators import method_decorator
from django.views.decorators.csrf import csrf_exempt

from rest_framework import status
from rest_framework.authentication import SessionAuthentication
from rest_framework.permissions import IsAuthenticated
from rest_framework.response import Response
from rest_framework.views import APIView

from .models import Job, GoogleCalendarConnection, Interview
from .serializers import JobSerializer, InterviewSerializer


logger = logging.getLogger(__name__)

GOOGLE_AUTH_URL = "https://accounts.google.com/o/oauth2/v2/auth"
GOOGLE_TOKEN_URL = "https://oauth2.googleapis.com/token"
GOOGLE_USERINFO_URL = "https://www.googleapis.com/oauth2/v2/userinfo"
GOOGLE_REVOKE_URL = "https://oauth2.googleapis.com/revoke"
GOOGLE_CALENDAR_EVENTS_URL = (
    "https://www.googleapis.com/calendar/v3/calendars/primary/events"
)
GOOGLE_SCOPES = (
    "https://www.googleapis.com/auth/calendar.events "
    "https://www.googleapis.com/auth/userinfo.email"
)

CURRENCY_SYMBOLS = {
    "in": "₹",
    "us": "$",
    "gb": "£",
    "ca": "CA$",
    "au": "A$",
    "de": "€",
    "fr": "€",
    "nl": "€",
    "sg": "S$",
}


# Session authentication without DRF's CSRF check
class CsrfExemptSessionAuthentication(SessionAuthentication):

    def enforce_csrf(self, request):
        return


def _format_salary(job_item, country):
    salary_min = job_item.get("salary_min")
    salary_max = job_item.get("salary_max")
    symbol = CURRENCY_SYMBOLS.get((country or "in").lower(), "")

    def fmt(val):
        try:
            num = float(val)
        except (TypeError, ValueError):
            return None
        if num <= 0:
            return None
        return f"{symbol}{int(round(num)):,}"

    low = fmt(salary_min)
    high = fmt(salary_max)

    if low and high:
        if low == high:
            return f"{low} / yr"
        return f"{low} - {high} / yr"
    if low:
        return f"From {low} / yr"
    if high:
        return f"Up to {high} / yr"
    return "Not disclosed"


def _is_google_configured():
    return bool(settings.GOOGLE_CLIENT_ID and settings.GOOGLE_CLIENT_SECRET)


def _get_valid_access_token(connection):
    """Return a valid Google access token, refreshing it if expired."""
    now = timezone.now()
    if (
        connection.access_token
        and connection.token_expiry
        and connection.token_expiry > now + timedelta(seconds=60)
    ):
        return connection.access_token

    if not connection.refresh_token:
        raise ValueError(
            "Google Calendar session expired. Please reconnect your Google account."
        )

    token_resp = requests.post(
        GOOGLE_TOKEN_URL,
        data={
            "client_id": settings.GOOGLE_CLIENT_ID,
            "client_secret": settings.GOOGLE_CLIENT_SECRET,
            "refresh_token": connection.refresh_token,
            "grant_type": "refresh_token",
        },
        timeout=10,
    )
    if token_resp.status_code != 200:
        logger.warning("Google token refresh failed: %s", token_resp.text)
        raise ValueError(
            "Unable to refresh Google Calendar access. Please reconnect your Google account."
        )

    payload = token_resp.json()
    new_token = payload.get("access_token")
    expires_in = int(payload.get("expires_in", 3600))
    if not new_token:
        raise ValueError("Google did not return a new access token.")

    connection.access_token = new_token
    connection.token_expiry = now + timedelta(seconds=expires_in)
    connection.save(update_fields=["access_token", "token_expiry", "updated_at"])
    return new_token


def _create_google_calendar_event(connection, interview):
    """Create a Google Calendar event for the given Interview instance."""
    access_token = _get_valid_access_token(connection)
    tz_name = getattr(settings, "TIME_ZONE", "Asia/Kolkata")
    tz = ZoneInfo(tz_name)

    start_dt = datetime.combine(
        interview.interview_date,
        interview.interview_time,
    ).replace(tzinfo=tz)
    end_dt = start_dt + timedelta(minutes=interview.duration_minutes or 60)

    summary = f"Interview: {interview.company}"
    if interview.job_title:
        summary = f"Interview: {interview.company} - {interview.job_title}"

    description_parts = [f"Company: {interview.company}"]
    if interview.job_title:
        description_parts.append(f"Role: {interview.job_title}")
    if interview.details:
        description_parts.append(f"\nDetails:\n{interview.details}")
    description_parts.append("\nScheduled via JobTracker Pro.")

    overrides = []
    if interview.reminder_minutes and interview.reminder_minutes > 0:
        overrides = [
            {"method": "popup", "minutes": interview.reminder_minutes},
            {"method": "email", "minutes": interview.reminder_minutes},
        ]

    event_body = {
        "summary": summary,
        "description": "\n".join(description_parts),
        "start": {
            "dateTime": start_dt.isoformat(),
            "timeZone": tz_name,
        },
        "end": {
            "dateTime": end_dt.isoformat(),
            "timeZone": tz_name,
        },
        "reminders": {
            "useDefault": False,
            "overrides": overrides,
        },
    }

    resp = requests.post(
        GOOGLE_CALENDAR_EVENTS_URL,
        headers={
            "Authorization": f"Bearer {access_token}",
            "Content-Type": "application/json",
        },
        json=event_body,
        timeout=10,
    )
    if resp.status_code not in (200, 201):
        logger.warning("Google Calendar event creation failed: %s", resp.text)
        try:
            err_msg = resp.json().get("error", {}).get("message", resp.text)
        except Exception:
            err_msg = resp.text
        raise ValueError(f"Google Calendar error: {err_msg}")

    return resp.json()


def _delete_google_calendar_event(connection, event_id):
    if not event_id:
        return
    try:
        access_token = _get_valid_access_token(connection)
        requests.delete(
            f"{GOOGLE_CALENDAR_EVENTS_URL}/{event_id}",
            headers={"Authorization": f"Bearer {access_token}"},
            timeout=10,
        )
    except Exception as exc:
        logger.warning("Failed to delete Google Calendar event %s: %s", event_id, exc)


def _interview_start_datetime(interview):
    tz = ZoneInfo(getattr(settings, "TIME_ZONE", "Asia/Kolkata"))
    return datetime.combine(
        interview.interview_date,
        interview.interview_time,
    ).replace(tzinfo=tz)


@method_decorator(csrf_exempt, name="dispatch")
class JobCreateView(APIView):

    authentication_classes = [CsrfExemptSessionAuthentication]
    permission_classes = [IsAuthenticated]

    def get(self, request):

        jobs = Job.objects.filter(
            user=request.user
        )

        serializer = JobSerializer(
            jobs,
            many=True
        )

        return Response(serializer.data)

    def post(self, request):

        serializer = JobSerializer(
            data=request.data
        )

        if serializer.is_valid():

            serializer.save(
                user=request.user
            )

            return Response(
                serializer.data,
                status=status.HTTP_201_CREATED
            )

        return Response(
            serializer.errors,
            status=status.HTTP_400_BAD_REQUEST
        )


@method_decorator(csrf_exempt, name="dispatch")
class JobDetailView(APIView):

    authentication_classes = [CsrfExemptSessionAuthentication]
    permission_classes = [IsAuthenticated]

    def put(self, request, pk):

        try:

            job = Job.objects.get(
                pk=pk,
                user=request.user
            )

        except Job.DoesNotExist:

            return Response(
                {"message": "Job not found"},
                status=status.HTTP_404_NOT_FOUND
            )

        serializer = JobSerializer(
            job,
            data=request.data
        )

        if serializer.is_valid():

            serializer.save()

            return Response(
                serializer.data,
                status=status.HTTP_200_OK
            )

        return Response(
            serializer.errors,
            status=status.HTTP_400_BAD_REQUEST
        )

    def patch(self, request, pk):

        try:

            job = Job.objects.get(
                pk=pk,
                user=request.user
            )

        except Job.DoesNotExist:

            return Response(
                {"message": "Job not found"},
                status=status.HTTP_404_NOT_FOUND
            )

        serializer = JobSerializer(
            job,
            data=request.data,
            partial=True
        )

        if serializer.is_valid():

            serializer.save()

            return Response(
                serializer.data,
                status=status.HTTP_200_OK
            )

        return Response(
            serializer.errors,
            status=status.HTTP_400_BAD_REQUEST
        )

    def delete(self, request, pk):

        try:

            job = Job.objects.get(
                pk=pk,
                user=request.user
            )

        except Job.DoesNotExist:

            return Response(
                {"message": "Job not found"},
                status=status.HTTP_404_NOT_FOUND
            )

        job.delete()

        return Response(
            {"message": "Job deleted successfully"},
            status=status.HTTP_204_NO_CONTENT
        )


@method_decorator(csrf_exempt, name="dispatch")
class ExternalJobsView(APIView):

    authentication_classes = [CsrfExemptSessionAuthentication]
    permission_classes = [IsAuthenticated]

    def get(self, request):
        search = (request.GET.get("search") or request.GET.get("what") or "").strip()
        skills = (request.GET.get("skills") or "").strip()
        location = (request.GET.get("location") or request.GET.get("where") or "").strip()

        try:
            page = max(1, int(request.GET.get("page", 1)))
        except (TypeError, ValueError):
            page = 1

        app_id = settings.ADZUNA_APP_ID
        app_key = settings.ADZUNA_APP_KEY
        country = (getattr(settings, "ADZUNA_COUNTRY", "in") or "in").lower()

        if not app_id or not app_key:
            return Response(
                {
                    "message": (
                        "Adzuna API credentials are not configured. "
                        "Add ADZUNA_APP_ID and ADZUNA_APP_KEY to job-tracker/.env "
                        "and restart the backend server."
                    ),
                    "configured": False,
                },
                status=status.HTTP_503_SERVICE_UNAVAILABLE,
            )

        combined_what = " ".join(part for part in [search, skills] if part).strip()
        if not combined_what:
            combined_what = "software developer"

        url = f"https://api.adzuna.com/v1/api/jobs/{country}/search/{page}"

        params = {
            "app_id": app_id,
            "app_key": app_key,
            "results_per_page": 12,
            "what": combined_what,
            "content-type": "application/json",
        }
        if location:
            params["where"] = location

        try:
            response = requests.get(
                url,
                params=params,
                timeout=12
            )
            response.raise_for_status()
            data = response.json()

            raw_results = data.get("results", []) or []
            enriched_results = []
            for item in raw_results:
                enriched = dict(item)
                enriched["salary_display"] = _format_salary(item, country)
                enriched_results.append(enriched)

            return Response(
                {
                    "count": data.get("count", len(enriched_results)),
                    "page": page,
                    "country": country,
                    "configured": True,
                    "results": enriched_results,
                },
                status=status.HTTP_200_OK
            )

        except requests.exceptions.RequestException as error:
            return Response(
                {
                    "message": "Unable to fetch jobs from Adzuna. Please check your API keys or try again.",
                    "error": str(error),
                },
                status=status.HTTP_502_BAD_GATEWAY
            )


@method_decorator(csrf_exempt, name="dispatch")
class GoogleCalendarStatusView(APIView):

    authentication_classes = [CsrfExemptSessionAuthentication]
    permission_classes = [IsAuthenticated]

    def get(self, request):
        configured = _is_google_configured()
        conn = GoogleCalendarConnection.objects.filter(user=request.user).first()
        return Response(
            {
                "configured": configured,
                "connected": bool(conn),
                "email": conn.google_email if conn else "",
                "redirect_uri": settings.GOOGLE_REDIRECT_URI,
            },
            status=status.HTTP_200_OK,
        )


@method_decorator(csrf_exempt, name="dispatch")
class GoogleCalendarConnectView(APIView):

    authentication_classes = [CsrfExemptSessionAuthentication]
    permission_classes = [IsAuthenticated]

    def get(self, request):
        if not _is_google_configured():
            return Response(
                {
                    "message": (
                        "Google OAuth credentials are not configured. "
                        "Add GOOGLE_CLIENT_ID and GOOGLE_CLIENT_SECRET to job-tracker/.env "
                        "and restart the backend server."
                    ),
                    "configured": False,
                },
                status=status.HTTP_503_SERVICE_UNAVAILABLE,
            )

        state = secrets.token_urlsafe(24)
        request.session["google_oauth_state"] = state
        request.session["google_oauth_user_id"] = request.user.id
        request.session.modified = True

        params = {
            "client_id": settings.GOOGLE_CLIENT_ID,
            "redirect_uri": settings.GOOGLE_REDIRECT_URI,
            "response_type": "code",
            "scope": GOOGLE_SCOPES,
            "access_type": "offline",
            "prompt": "consent",
            "include_granted_scopes": "true",
            "state": state,
        }

        return Response(
            {"auth_url": f"{GOOGLE_AUTH_URL}?{urlencode(params)}"},
            status=status.HTTP_200_OK,
        )


@method_decorator(csrf_exempt, name="dispatch")
class GoogleCalendarCallbackView(APIView):

    authentication_classes = [CsrfExemptSessionAuthentication]
    permission_classes = []

    def get(self, request):
        frontend_url = settings.FRONTEND_URL.rstrip("/")

        def redirect_error(reason):
            query = urlencode({"calendar": "error", "reason": reason})
            return HttpResponseRedirect(f"{frontend_url}/?{query}")

        error = request.GET.get("error")
        if error:
            return redirect_error(f"Google authorization cancelled ({error}).")

        code = request.GET.get("code")
        state = request.GET.get("state") or ""
        expected_state = request.session.pop("google_oauth_state", None)
        session_user_id = request.session.pop("google_oauth_user_id", None)

        if not code:
            return redirect_error("Missing authorization code from Google.")

        if not expected_state or not secrets.compare_digest(state, expected_state):
            return redirect_error("Invalid OAuth state. Please try connecting again.")

        user = request.user if request.user.is_authenticated else None
        if user is None and session_user_id:
            user = User.objects.filter(pk=session_user_id).first()

        if user is None:
            return redirect_error("Please log in to JobTracker before connecting Google Calendar.")

        try:
            token_resp = requests.post(
                GOOGLE_TOKEN_URL,
                data={
                    "code": code,
                    "client_id": settings.GOOGLE_CLIENT_ID,
                    "client_secret": settings.GOOGLE_CLIENT_SECRET,
                    "redirect_uri": settings.GOOGLE_REDIRECT_URI,
                    "grant_type": "authorization_code",
                },
                timeout=12,
            )
            if token_resp.status_code != 200:
                logger.warning("Google OAuth token exchange failed: %s", token_resp.text)
                return redirect_error("Failed to exchange Google authorization code.")

            token_data = token_resp.json()
            access_token = token_data.get("access_token")
            refresh_token = token_data.get("refresh_token", "")
            expires_in = int(token_data.get("expires_in", 3600))

            if not access_token:
                return redirect_error("Google did not return an access token.")

            google_email = ""
            try:
                info_resp = requests.get(
                    GOOGLE_USERINFO_URL,
                    headers={"Authorization": f"Bearer {access_token}"},
                    timeout=8,
                )
                if info_resp.status_code == 200:
                    google_email = info_resp.json().get("email", "")
            except requests.exceptions.RequestException:
                pass

            existing = GoogleCalendarConnection.objects.filter(user=user).first()
            token_expiry = timezone.now() + timedelta(seconds=expires_in)

            if existing:
                existing.access_token = access_token
                if refresh_token:
                    existing.refresh_token = refresh_token
                existing.token_expiry = token_expiry
                if google_email:
                    existing.google_email = google_email
                existing.save()
            else:
                GoogleCalendarConnection.objects.create(
                    user=user,
                    google_email=google_email,
                    access_token=access_token,
                    refresh_token=refresh_token,
                    token_expiry=token_expiry,
                )

            return HttpResponseRedirect(f"{frontend_url}/?calendar=connected")

        except requests.exceptions.RequestException as exc:
            logger.exception("Google OAuth network error")
            return redirect_error(f"Network error contacting Google: {exc}")


@method_decorator(csrf_exempt, name="dispatch")
class GoogleCalendarDisconnectView(APIView):

    authentication_classes = [CsrfExemptSessionAuthentication]
    permission_classes = [IsAuthenticated]

    def post(self, request):
        conn = GoogleCalendarConnection.objects.filter(user=request.user).first()
        if not conn:
            return Response(
                {"message": "Google Calendar is not connected."},
                status=status.HTTP_200_OK,
            )

        token_to_revoke = conn.refresh_token or conn.access_token
        if token_to_revoke:
            try:
                requests.post(
                    GOOGLE_REVOKE_URL,
                    params={"token": token_to_revoke},
                    timeout=5,
                )
            except requests.exceptions.RequestException:
                pass

        conn.delete()
        return Response(
            {"message": "Google Calendar disconnected successfully."},
            status=status.HTTP_200_OK,
        )


@method_decorator(csrf_exempt, name="dispatch")
class InterviewListCreateView(APIView):

    authentication_classes = [CsrfExemptSessionAuthentication]
    permission_classes = [IsAuthenticated]

    def get(self, request):
        include_past = request.GET.get("include_past", "false").lower() == "true"
        interviews = Interview.objects.filter(user=request.user)

        if not include_past:
            now_local = timezone.localtime(timezone.now())
            filtered = [
                iv for iv in interviews
                if _interview_start_datetime(iv) >= now_local - timedelta(hours=1)
            ]
        else:
            filtered = list(interviews)

        serializer = InterviewSerializer(filtered, many=True)
        return Response(serializer.data, status=status.HTTP_200_OK)

    def post(self, request):
        serializer = InterviewSerializer(data=request.data)
        if not serializer.is_valid():
            return Response(serializer.errors, status=status.HTTP_400_BAD_REQUEST)

        job_obj = serializer.validated_data.get("job")
        if job_obj and job_obj.user_id != request.user.id:
            return Response(
                {"message": "Selected job does not belong to your account."},
                status=status.HTTP_403_FORBIDDEN,
            )

        interview = serializer.save(user=request.user)

        sync_to_google = request.data.get("sync_to_google", True)
        if isinstance(sync_to_google, str):
            sync_to_google = sync_to_google.lower() != "false"

        synced = False
        sync_error = ""
        conn = GoogleCalendarConnection.objects.filter(user=request.user).first()

        if sync_to_google and conn:
            try:
                event = _create_google_calendar_event(conn, interview)
                interview.google_event_id = event.get("id", "")
                interview.google_event_link = event.get("htmlLink", "")
                interview.save(update_fields=["google_event_id", "google_event_link"])
                synced = True
            except Exception as exc:
                sync_error = str(exc)

        data = InterviewSerializer(interview).data
        data["synced_to_google"] = synced
        if sync_error:
            data["sync_error"] = sync_error

        return Response(data, status=status.HTTP_201_CREATED)


@method_decorator(csrf_exempt, name="dispatch")
class InterviewDetailView(APIView):

    authentication_classes = [CsrfExemptSessionAuthentication]
    permission_classes = [IsAuthenticated]

    def delete(self, request, pk):
        try:
            interview = Interview.objects.get(pk=pk, user=request.user)
        except Interview.DoesNotExist:
            return Response(
                {"message": "Interview not found."},
                status=status.HTTP_404_NOT_FOUND,
            )

        if interview.google_event_id:
            conn = GoogleCalendarConnection.objects.filter(user=request.user).first()
            if conn:
                _delete_google_calendar_event(conn, interview.google_event_id)

        interview.delete()
        return Response(
            {"message": "Interview deleted successfully."},
            status=status.HTTP_200_OK,
        )


@method_decorator(csrf_exempt, name="dispatch")
class InterviewSyncView(APIView):

    authentication_classes = [CsrfExemptSessionAuthentication]
    permission_classes = [IsAuthenticated]

    def post(self, request, pk):
        try:
            interview = Interview.objects.get(pk=pk, user=request.user)
        except Interview.DoesNotExist:
            return Response(
                {"message": "Interview not found."},
                status=status.HTTP_404_NOT_FOUND,
            )

        if interview.google_event_id:
            return Response(
                {
                    **InterviewSerializer(interview).data,
                    "synced_to_google": True,
                    "message": "Interview is already synced to Google Calendar.",
                },
                status=status.HTTP_200_OK,
            )

        conn = GoogleCalendarConnection.objects.filter(user=request.user).first()
        if not conn:
            return Response(
                {"message": "Please connect your Google Calendar first."},
                status=status.HTTP_400_BAD_REQUEST,
            )

        try:
            event = _create_google_calendar_event(conn, interview)
            interview.google_event_id = event.get("id", "")
            interview.google_event_link = event.get("htmlLink", "")
            interview.save(update_fields=["google_event_id", "google_event_link"])
        except Exception as exc:
            return Response(
                {"message": str(exc)},
                status=status.HTTP_502_BAD_GATEWAY,
            )

        data = InterviewSerializer(interview).data
        data["synced_to_google"] = True
        data["message"] = "Interview added to Google Calendar!"
        return Response(data, status=status.HTTP_200_OK)


@method_decorator(csrf_exempt, name="dispatch")
class InterviewRemindersView(APIView):

    authentication_classes = [CsrfExemptSessionAuthentication]
    permission_classes = [IsAuthenticated]

    def get(self, request):
        now_local = timezone.localtime(timezone.now())
        interviews = Interview.objects.filter(user=request.user)
        reminders = []

        for iv in interviews:
            start_dt = _interview_start_datetime(iv)
            delta_minutes = (start_dt - now_local).total_seconds() / 60

            # Show interviews happening within the next 48 hours or within the configured reminder window
            window = max(iv.reminder_minutes or 30, 48 * 60)
            if -60 <= delta_minutes <= window:
                item = InterviewSerializer(iv).data
                item["minutes_until"] = int(round(delta_minutes))
                item["is_urgent"] = delta_minutes <= max(iv.reminder_minutes or 30, 60)
                reminders.append(item)

        return Response(reminders, status=status.HTTP_200_OK)
