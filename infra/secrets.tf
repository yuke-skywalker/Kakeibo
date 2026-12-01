# ---------------------------------------------------------------------------
# AWS Secrets Manager — holds the two application secrets (DB password,
# JWT signing key) outside of Terraform state.
#
# Workflow:
#   1. Terraform creates the empty secret envelopes (this file).
#   2. A human populates the values with `aws secretsmanager put-secret-value`.
#   3. The ECS task execution role pulls them at container startup and
#      injects as env vars into the API container.
#
# Terraform never reads or writes the secret_string, so rotating a
# password is a single CLI command with no `terraform apply` needed.
# ---------------------------------------------------------------------------

resource "aws_secretsmanager_secret" "db_password" {
  name                    = "${var.project}/db-password"
  description             = "Postgres master password for ${var.project}-postgres"
  recovery_window_in_days = 0 # delete immediately on destroy — personal project
}

resource "aws_secretsmanager_secret" "jwt_key" {
  name                    = "${var.project}/jwt-key"
  description             = "HMAC-SHA256 signing key for API-issued JWTs"
  recovery_window_in_days = 0
}

# ---------------------------------------------------------------------------
# Grant the ECS task execution role permission to fetch these two secrets
# at container start time. ECS Agent reads them before the container runs
# and injects them via the task definition's `secrets` list.
# ---------------------------------------------------------------------------

data "aws_iam_policy_document" "secrets_read" {
  statement {
    sid     = "ReadKakeiboSecrets"
    actions = ["secretsmanager:GetSecretValue"]
    resources = [
      aws_secretsmanager_secret.db_password.arn,
      aws_secretsmanager_secret.jwt_key.arn,
    ]
  }
}

resource "aws_iam_policy" "secrets_read" {
  name   = "${var.project}-ecs-secrets-read"
  policy = data.aws_iam_policy_document.secrets_read.json
}

resource "aws_iam_role_policy_attachment" "ecs_task_execution_secrets" {
  role       = aws_iam_role.ecs_task_execution.name
  policy_arn = aws_iam_policy.secrets_read.arn
}

output "db_password_secret_arn" {
  description = "Run `aws secretsmanager put-secret-value --secret-id <arn> --secret-string <value>` to set."
  value       = aws_secretsmanager_secret.db_password.arn
}

output "jwt_key_secret_arn" {
  description = "Run `aws secretsmanager put-secret-value --secret-id <arn> --secret-string <value>` to set."
  value       = aws_secretsmanager_secret.jwt_key.arn
}
