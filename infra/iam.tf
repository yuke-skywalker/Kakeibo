# ---------------------------------------------------------------------------
# IAM — the ECS task execution role.
#
# Fargate itself needs permission to:
#   - pull images from ECR
#   - write container stdout to CloudWatch Logs
# These are granted via the "execution role", which Fargate assumes before
# launching your task. Separate from any permissions your application code
# needs at runtime (those would go in a "task role").
# ---------------------------------------------------------------------------

data "aws_iam_policy_document" "ecs_task_execution_trust" {
  statement {
    actions = ["sts:AssumeRole"]
    principals {
      type        = "Service"
      identifiers = ["ecs-tasks.amazonaws.com"]
    }
  }
}

resource "aws_iam_role" "ecs_task_execution" {
  name               = "${var.project}-ecs-task-execution"
  assume_role_policy = data.aws_iam_policy_document.ecs_task_execution_trust.json
}

# AWS-managed policy that grants exactly the ECR pull + CloudWatch log actions.
resource "aws_iam_role_policy_attachment" "ecs_task_execution" {
  role       = aws_iam_role.ecs_task_execution.name
  policy_arn = "arn:aws:iam::aws:policy/service-role/AmazonECSTaskExecutionRolePolicy"
}
