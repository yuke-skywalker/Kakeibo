output "alb_url" {
  description = "Public URL for the Kakeibo app."
  value       = "http://${aws_lb.main.dns_name}"
}

output "api_ecr_repo" {
  description = "Push API images here."
  value       = aws_ecr_repository.api.repository_url
}

output "web_ecr_repo" {
  description = "Push Web images here."
  value       = aws_ecr_repository.web.repository_url
}

output "rds_endpoint" {
  description = "Postgres endpoint for `dotnet ef database update`."
  value       = aws_db_instance.postgres.address
}
