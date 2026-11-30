# ---------------------------------------------------------------------------
# CloudWatch log groups — ECS tasks stream stdout here.
# retention_in_days = 7 keeps storage cost basically zero.
# ---------------------------------------------------------------------------

resource "aws_cloudwatch_log_group" "api" {
  name              = "/ecs/${var.project}-api"
  retention_in_days = 7
}

resource "aws_cloudwatch_log_group" "web" {
  name              = "/ecs/${var.project}-web"
  retention_in_days = 7
}
