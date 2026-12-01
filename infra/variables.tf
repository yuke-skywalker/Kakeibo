variable "aws_profile" {
  description = "AWS CLI profile to use for provisioning."
  type        = string
  default     = "kakeibo"
}

variable "region" {
  description = "AWS region. Sydney = closest to NZ."
  type        = string
  default     = "ap-southeast-2"
}

variable "project" {
  description = "Prefix for named resources."
  type        = string
  default     = "kakeibo"
}

variable "api_image_tag" {
  description = "Image tag to deploy for the API service."
  type        = string
  default     = "latest"
}

variable "web_image_tag" {
  description = "Image tag to deploy for the Web service."
  type        = string
  default     = "latest"
}

variable "db_name" {
  description = "Postgres database name."
  type        = string
  default     = "kakeibo"
}

variable "db_username" {
  description = "Master Postgres user. Change the password via a separate variable."
  type        = string
  default     = "kakeibo"
}

variable "db_password" {
  description = "Master Postgres password — ONLY used at RDS creation time. After create, lifecycle.ignore_changes prevents Terraform from ever touching it; rotations happen via Secrets Manager + aws rds modify-db-instance."
  type        = string
  sensitive   = true
}

variable "my_ip_cidr" {
  description = "Your laptop's public IP in CIDR form, e.g. 203.0.113.42/32. Used so EF Core migrations can reach RDS. Tighten later."
  type        = string
}

variable "alerts_email" {
  description = "Email that CloudWatch alarms (e.g. API 5xx) send SNS notifications to."
  type        = string
}
