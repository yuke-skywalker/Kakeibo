terraform {
  required_version = ">= 1.17.0"

  required_providers {
    aws = {
      source  = "hashicorp/aws"
      version = "~> 5.80"
    }
  }

  # Remote state so apply/destroy cycles don't lose track of what we created.
  # The bucket + lock table were created out-of-band in Phase 3 bootstrap.
  backend "s3" {
    bucket       = "kakeibo-tfstate-197309152512"
    key          = "kakeibo/terraform.tfstate"
    region       = "ap-southeast-2"
    use_lockfile = true
    encrypt      = true
    profile      = "kakeibo"
  }
}

provider "aws" {
  region  = var.region
  profile = var.aws_profile

  default_tags {
    tags = {
      Project   = "kakeibo"
      ManagedBy = "terraform"
    }
  }
}
