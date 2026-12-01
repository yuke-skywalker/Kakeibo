# ---------------------------------------------------------------------------
# Phase 7a — monitoring
#
# Three pieces:
#   1. CloudWatch metric filters that extract structured fields from the
#      Serilog JSON log stream (5xx counts, failed login counts).
#   2. One alarm wired to an SNS topic -> email you when API 5xx > 0.
#   3. A dashboard that stitches ALB, ECS, RDS and log-derived metrics.
# ---------------------------------------------------------------------------

# App-alerts SNS topic (separate from the us-east-1 billing topic so
# billing noise doesn't mix with runtime alerts).
resource "aws_sns_topic" "app_alerts" {
  name = "${var.project}-app-alerts"
}

resource "aws_sns_topic_subscription" "app_alerts_email" {
  topic_arn              = aws_sns_topic.app_alerts.arn
  protocol               = "email"
  endpoint               = var.alerts_email
  endpoint_auto_confirms = false # AWS sends a confirm link; click it in your inbox
}

# ---------------------------------------------------------------------------
# Metric filters — derive custom metrics from structured logs.
# Serilog's CompactJsonFormatter emits `{ "@l": "Information", "@t": "...",
# "StatusCode": 500, ... }`, so we can match on StatusCode >= 500.
# ---------------------------------------------------------------------------

resource "aws_cloudwatch_log_metric_filter" "api_5xx" {
  name           = "${var.project}-api-5xx"
  log_group_name = aws_cloudwatch_log_group.api.name
  # JSON pattern: match any log event where StatusCode >= 500.
  pattern = "{ $.StatusCode >= 500 }"

  metric_transformation {
    name          = "Api5xxCount"
    namespace     = "Kakeibo/API"
    value         = "1"
    default_value = "0"
    unit          = "Count"
  }
}

resource "aws_cloudwatch_log_metric_filter" "api_failed_logins" {
  name           = "${var.project}-api-failed-logins"
  log_group_name = aws_cloudwatch_log_group.api.name
  pattern        = "{ $.RequestPath = \"/api/auth/login\" && $.StatusCode = 401 }"

  metric_transformation {
    name          = "AuthFailedLogins"
    namespace     = "Kakeibo/API"
    value         = "1"
    default_value = "0"
    unit          = "Count"
  }
}

# ---------------------------------------------------------------------------
# Alarms — one real one (5xx alerts), and a hint of where to add more.
# ---------------------------------------------------------------------------

resource "aws_cloudwatch_metric_alarm" "api_5xx" {
  alarm_name          = "${var.project}-api-5xx"
  alarm_description   = "API returned a 5xx response in the last 5 minutes."
  comparison_operator = "GreaterThanThreshold"
  evaluation_periods  = 1
  threshold           = 0
  metric_name         = "Api5xxCount"
  namespace           = "Kakeibo/API"
  period              = 300
  statistic           = "Sum"
  treat_missing_data  = "notBreaching"

  alarm_actions = [aws_sns_topic.app_alerts.arn]
  ok_actions    = [aws_sns_topic.app_alerts.arn]
}

# ---------------------------------------------------------------------------
# Dashboard — a single pane showing the health of the stack.
# ---------------------------------------------------------------------------

resource "aws_cloudwatch_dashboard" "main" {
  dashboard_name = "${var.project}-overview"

  dashboard_body = jsonencode({
    widgets = [
      {
        type       = "metric"
        x          = 0
        y          = 0
        width      = 12
        height     = 6
        properties = {
          title   = "ALB — request rate"
          region  = var.region
          view    = "timeSeries"
          stacked = false
          metrics = [
            ["AWS/ApplicationELB", "RequestCount", "LoadBalancer", "app/${aws_lb.main.name}/${split("/", aws_lb.main.arn)[3]}", { stat = "Sum", label = "Requests" }],
          ]
          period = 60
        }
      },
      {
        type       = "metric"
        x          = 12
        y          = 0
        width      = 12
        height     = 6
        properties = {
          title   = "ALB — target response time (p95)"
          region  = var.region
          view    = "timeSeries"
          stacked = false
          metrics = [
            ["AWS/ApplicationELB", "TargetResponseTime", "LoadBalancer", "app/${aws_lb.main.name}/${split("/", aws_lb.main.arn)[3]}", { stat = "p95", label = "p95" }],
            ["...", { stat = "p50", label = "p50" }],
          ]
          period = 60
        }
      },
      {
        type       = "metric"
        x          = 0
        y          = 6
        width      = 12
        height     = 6
        properties = {
          title   = "API 5xx (custom metric from Serilog)"
          region  = var.region
          view    = "timeSeries"
          metrics = [
            ["Kakeibo/API", "Api5xxCount", { stat = "Sum", label = "5xx responses" }],
            [".", "AuthFailedLogins", { stat = "Sum", label = "Failed logins" }],
          ]
          period = 60
        }
      },
      {
        type       = "metric"
        x          = 12
        y          = 6
        width      = 12
        height     = 6
        properties = {
          title   = "ECS — CPU & memory (API)"
          region  = var.region
          view    = "timeSeries"
          metrics = [
            ["AWS/ECS", "CPUUtilization", "ClusterName", aws_ecs_cluster.main.name, "ServiceName", aws_ecs_service.api.name, { stat = "Average", label = "CPU %" }],
            [".", "MemoryUtilization", ".", ".", ".", ".", { stat = "Average", label = "Memory %" }],
          ]
          period = 60
        }
      },
      {
        type       = "metric"
        x          = 0
        y          = 12
        width      = 24
        height     = 6
        properties = {
          title   = "RDS — CPU & connections"
          region  = var.region
          view    = "timeSeries"
          metrics = [
            ["AWS/RDS", "CPUUtilization", "DBInstanceIdentifier", aws_db_instance.postgres.id, { stat = "Average", label = "CPU %" }],
            [".", "DatabaseConnections", ".", ".", { stat = "Average", label = "Connections", yAxis = "right" }],
          ]
          period = 60
        }
      },
    ]
  })
}

output "dashboard_url" {
  description = "Open to see live health of the stack."
  value       = "https://${var.region}.console.aws.amazon.com/cloudwatch/home?region=${var.region}#dashboards:name=${aws_cloudwatch_dashboard.main.dashboard_name}"
}
