# ---------------------------------------------------------------------------
# RDS Postgres.
# db.t4g.micro + 20 GB gp3 is the smallest sensible footprint:
#   - ~$12/month if left running
#   - still within the AWS Free Tier for 12 months on new accounts
# Single-AZ (no hot standby). publicly_accessible = true so we can run
# `dotnet ef database update` from the laptop during initial setup — the
# RDS security group still gates who can connect.
# ---------------------------------------------------------------------------

resource "aws_db_subnet_group" "main" {
  name       = "${var.project}-db"
  subnet_ids = aws_subnet.public[*].id

  tags = {
    Name = "${var.project}-db"
  }
}

resource "aws_db_instance" "postgres" {
  identifier = "${var.project}-postgres"

  engine         = "postgres"
  engine_version = "16"
  instance_class = "db.t4g.micro"

  allocated_storage     = 20
  max_allocated_storage = 50
  storage_type          = "gp3"
  storage_encrypted     = true

  db_name  = var.db_name
  username = var.db_username
  password = var.db_password

  db_subnet_group_name   = aws_db_subnet_group.main.name
  vpc_security_group_ids = [aws_security_group.rds.id]
  publicly_accessible    = true
  multi_az               = false

  backup_retention_period = 0 # no backups for personal project
  skip_final_snapshot     = true
  apply_immediately       = true

  tags = {
    Name = "${var.project}-postgres"
  }

  # Password is set once at create time; after that it lives in the
  # kakeibo/db-password Secrets Manager secret and is managed outside
  # Terraform. Rotating = update the secret + `aws rds modify-db-instance
  # --master-user-password <new>` — no `terraform apply` involved.
  lifecycle {
    ignore_changes = [password]
  }
}
