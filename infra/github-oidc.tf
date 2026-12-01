# ---------------------------------------------------------------------------
# GitHub OIDC trust — lets Actions in the yuke-skywalker/Kakeibo repo
# assume an AWS role without any long-lived access keys stored in GitHub.
#
# How it works:
#   1. GitHub Actions requests a short-lived JWT from GitHub's own OIDC provider
#   2. AWS trusts that provider (via the aws_iam_openid_connect_provider below)
#   3. The workflow calls sts:AssumeRoleWithWebIdentity using the JWT
#   4. AWS returns 1-hour credentials scoped to this role
#   5. The workflow uses those credentials to push images + update ECS
# ---------------------------------------------------------------------------

# The OIDC provider is an account-wide one-off. Created here so terraform
# destroy also removes it. If you later use GitHub OIDC from another project,
# move this to a dedicated "shared" Terraform workspace.
resource "aws_iam_openid_connect_provider" "github" {
  url             = "https://token.actions.githubusercontent.com"
  client_id_list  = ["sts.amazonaws.com"]
  thumbprint_list = ["6938fd4d98bab03faadb97b34396831e3780aea1"]
}

# Trust policy — only this exact repo, only the main branch, can assume the role.
data "aws_iam_policy_document" "github_trust" {
  statement {
    actions = ["sts:AssumeRoleWithWebIdentity"]

    principals {
      type        = "Federated"
      identifiers = [aws_iam_openid_connect_provider.github.arn]
    }

    condition {
      test     = "StringEquals"
      variable = "token.actions.githubusercontent.com:aud"
      values   = ["sts.amazonaws.com"]
    }

    # GitHub emits an enhanced sub claim with numeric IDs for owner and
    # repo (20661022 = yuke-skywalker user ID, 1471151506 = Kakeibo repo
    # ID). Using the IDs instead of the display names means renames don't
    # silently break deploys. Pinned to refs/tags/* so a plain push can
    # never reach prod — only a tag does.
    condition {
      test     = "StringLike"
      variable = "token.actions.githubusercontent.com:sub"
      values   = ["repo:yuke-skywalker@20661022/Kakeibo@1471151506:ref:refs/tags/*"]
    }
  }
}

resource "aws_iam_role" "github_deploy" {
  name               = "${var.project}-github-deploy"
  assume_role_policy = data.aws_iam_policy_document.github_trust.json
}

# Permissions the workflow needs:
#   - Pull ECR auth token (so Docker can log in)
#   - Push images to our two ECR repositories
#   - Describe + update our two ECS services
#   - Register new task definitions when env vars change
data "aws_iam_policy_document" "github_deploy" {
  statement {
    sid       = "ECRAuth"
    actions   = ["ecr:GetAuthorizationToken"]
    resources = ["*"]
  }

  statement {
    sid = "ECRPushPull"
    actions = [
      "ecr:BatchCheckLayerAvailability",
      "ecr:CompleteLayerUpload",
      "ecr:InitiateLayerUpload",
      "ecr:PutImage",
      "ecr:UploadLayerPart",
      "ecr:BatchGetImage",
      "ecr:GetDownloadUrlForLayer",
    ]
    resources = [
      aws_ecr_repository.api.arn,
      aws_ecr_repository.web.arn,
    ]
  }

  statement {
    sid = "ECSDeploy"
    actions = [
      "ecs:DescribeServices",
      "ecs:UpdateService",
      "ecs:DescribeTaskDefinition",
      "ecs:RegisterTaskDefinition",
      "ecs:DescribeTasks",
      "ecs:ListTasks",
    ]
    resources = ["*"]
  }

  # Needed by RegisterTaskDefinition to attach the task execution role.
  statement {
    sid       = "PassTaskRoles"
    actions   = ["iam:PassRole"]
    resources = [aws_iam_role.ecs_task_execution.arn]
  }
}

resource "aws_iam_policy" "github_deploy" {
  name   = "${var.project}-github-deploy"
  policy = data.aws_iam_policy_document.github_deploy.json
}

resource "aws_iam_role_policy_attachment" "github_deploy" {
  role       = aws_iam_role.github_deploy.name
  policy_arn = aws_iam_policy.github_deploy.arn
}

output "github_deploy_role_arn" {
  description = "Set this as AWS_DEPLOY_ROLE_ARN in GitHub Actions."
  value       = aws_iam_role.github_deploy.arn
}
