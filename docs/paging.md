# Paging

## Channels by severity

| Severity | Chat | Email to responders | Phone call | Next responder after |
| --- | --- | --- | --- | --- |
| Critical | Yes | Yes | Yes | 2 minutes |
| High | Yes | Yes | Yes | 5 minutes |
| Medium | Yes | No | No | Not applicable |
| Low | Yes | No | No | Not applicable |

The times are defaults in Beacon Settings. An admin can change them.

## Who Beacon calls

Beacon Settings has an ordered list of responders. Each active responder must be an enabled user with the Beacon Responder or Beacon Admin role, because an answered call acknowledges as that person. Beacon calls the primary override until its end time, when that person is an active responder. Else it calls the first active responder. When the responder does not acknowledge in the backup time, Beacon calls the next one. After the last responder, Beacon starts another round after the repeat interval, 15 minutes by default. When phone calls and email are both off in Beacon Settings, Beacon stops the calls at once and says so in chat, so the incident does not show calls that nobody gets.

A High or Critical incident continues until a person acknowledges, or until all its alerts recover. When a new alert joins a recovered incident that nobody acknowledged, the calls start again. While every open alert of the incident is in a maintenance or a silence, the calls wait.

## Acknowledge

The call says the severity of the incident and what happened, without IDs, twice, in a neural voice. When the responder answers the call, Beacon acknowledges the incident. Twilio reports the answer to a callback URL that holds a token for that call, so Beacon needs a Twilio API key and not the account Auth Token. Beacon accepts a callback only with the token of a call notification, from the Twilio account in Beacon Settings, for the same call, and for 1 hour after the call. It follows a merge to the open incident and ignores repeated callbacks. A call that is answered after the incident closed acknowledges nothing. When Twilio reports that the call failed, Beacon posts to chat at most once for each incident and channel in an hour.

Staff acknowledge with the Acknowledge action. Chat tools and scripts can call the same action:

```text
POST /api/v2/document/Beacon%20Incident/<name>/method/acknowledge
```

## Escalation states

| From | Event | To |
| --- | --- | --- |
| None | Incident created, and its resource has a parent | Waiting, for the notification delay |
| None, Waiting | The notification delay ends, the resource has no parent, or Notify On-call | Calling |
| Calling | No acknowledge in the backup time | Calling the next responder |
| Calling | The Acknowledge action or an answered call | Done |
| Waiting, Calling | The incident merges or resolves, or all its alerts recover | Done |
| Done | A new alert joins a recovered incident that nobody acknowledged | Calling |

## Calls and emails pause

"Calls and emails paused" in Beacon Settings stops all calls and emails, for example after a database restore. Escalations continue when the pause ends.

## Emails to responders

Each email is a report card from `beacon/templates/emails/` with the incident's severity, status, start time, regions and alerts, and a link to the incident. The subject is `[Severity][Incident] Title`.

| Email | Sent to | When |
| --- | --- | --- |
| New incident | Every active responder | A High or Critical incident starts |
| Escalation | The responder that Beacon calls | Each call round, with the call. One email for each responder in each round. |
| Incident resolved | Every active responder | A High or Critical incident resolves. It shows the closing note. |

## Delivery

Beacon writes each notification row in the same transaction as the change that caused it. A job sends it after the commit, on the `short` queue, so a page does not wait behind slow region runs. The job first moves the row from Queued to Sending, so a second job sends nothing. When paging is paused, or the channel or the responder is disabled when the job runs, the row becomes Cancelled. A row that stays in Sending means that the job stopped during the call to the provider. Beacon does not send it again, because the provider may have it. After 10 minutes the row becomes Failed, and Beacon tells chat about a call or email that may be lost. Each minute, the scheduler queues again each row that is Queued for more than 1 minute, so a lost job does not lose a notification. A row that is Queued for 1 hour becomes Failed.

Chat messages use Markdown, and the incident name links to the incident in Desk. The message for a new incident or a raised severity starts with the severity, the incident and the region, then shows a table with the resource and detail of the alert. The message for joined alerts shows the same table with the alert title. The message for a resolved incident shows it for the alerts of the incident, with how long each alert fired, or `silenced` for an alert that still fired at resolve. A table shows up to 5 alerts, then the number of the others. The value of an alert is only on its form, because it has no unit. Alert and incident titles are `<rule> on <resource>`, with the resource title, or the resource ID when it has no title.

When a call or an email fails, Beacon posts to chat who did not get it, with a link to the notification. It posts at most one such message for each incident and channel in an hour. The error stays on the notification, because a provider response can hold data that chat must not show. For an email, Sent means that Frappe accepted it into the Email Queue. Frappe sends it later and records a delivery error on the Email Queue row, not on the notification.

A queued call, or an escalation email with a call round, is cancelled when its incident closed or its escalation stopped before the job sent it. A closing email with call round 0 is still sent.

## Heartbeat

Each minute, Beacon sends a heartbeat to an external service. Beacon holds the heartbeat while a rule evaluation or a queued notification is more than 5 minutes late. So the external service calls the team when Beacon or its workers stop.
