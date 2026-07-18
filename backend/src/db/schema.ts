export const schemaStatements: string[] = [
  `CREATE TABLE IF NOT EXISTS otel_traces (
    trace_id VARCHAR NOT NULL,
    span_id VARCHAR NOT NULL,
    parent_span_id VARCHAR,
    name VARCHAR NOT NULL,
    service_name VARCHAR NOT NULL,
    kind VARCHAR,
    start_time TIMESTAMP NOT NULL,
    end_time TIMESTAMP NOT NULL,
    duration_ms DOUBLE,
    status_code VARCHAR,
    attributes JSON,
    events JSON,
    links JSON,
    resource_attributes JSON
  )`,
  `CREATE INDEX IF NOT EXISTS idx_traces_trace_id ON otel_traces(trace_id)`,
  `CREATE INDEX IF NOT EXISTS idx_traces_service ON otel_traces(service_name)`,
  `CREATE INDEX IF NOT EXISTS idx_traces_start ON otel_traces(start_time)`,

  `CREATE TABLE IF NOT EXISTS otel_logs (
    timestamp TIMESTAMP NOT NULL,
    observed_timestamp TIMESTAMP,
    trace_id VARCHAR,
    span_id VARCHAR,
    severity_text VARCHAR,
    severity_number INTEGER,
    body VARCHAR,
    service_name VARCHAR,
    attributes JSON,
    resource_attributes JSON
  )`,
  `CREATE INDEX IF NOT EXISTS idx_logs_time ON otel_logs(timestamp)`,
  `CREATE INDEX IF NOT EXISTS idx_logs_service ON otel_logs(service_name)`,
  `CREATE INDEX IF NOT EXISTS idx_logs_trace ON otel_logs(trace_id)`,

  `CREATE TABLE IF NOT EXISTS otel_metrics (
    timestamp TIMESTAMP NOT NULL,
    metric_name VARCHAR NOT NULL,
    metric_description VARCHAR,
    metric_unit VARCHAR,
    metric_type VARCHAR,
    value DOUBLE,
    attributes JSON,
    resource_attributes JSON,
    service_name VARCHAR
  )`,
  `CREATE INDEX IF NOT EXISTS idx_metrics_time ON otel_metrics(timestamp)`,
  `CREATE INDEX IF NOT EXISTS idx_metrics_name ON otel_metrics(metric_name)`,
  `CREATE INDEX IF NOT EXISTS idx_metrics_service ON otel_metrics(service_name)`,

  `CREATE TABLE IF NOT EXISTS dashboards (
    id VARCHAR PRIMARY KEY,
    name VARCHAR NOT NULL,
    description VARCHAR,
    is_default BOOLEAN NOT NULL DEFAULT false,
    created_at TIMESTAMP NOT NULL,
    updated_at TIMESTAMP NOT NULL
  )`,

  `CREATE TABLE IF NOT EXISTS dashboard_widgets (
    id VARCHAR PRIMARY KEY,
    dashboard_id VARCHAR NOT NULL,
    widget_type VARCHAR NOT NULL,
    title VARCHAR NOT NULL,
    grid_column INTEGER NOT NULL,
    grid_row INTEGER NOT NULL,
    col_span INTEGER NOT NULL DEFAULT 1,
    row_span INTEGER NOT NULL DEFAULT 1,
    config JSON,
    created_at TIMESTAMP NOT NULL,
    updated_at TIMESTAMP NOT NULL
  )`,
  `CREATE INDEX IF NOT EXISTS idx_dashboard_widgets_dashboard_id ON dashboard_widgets(dashboard_id)`,

  `CREATE TABLE IF NOT EXISTS budgets (
    id VARCHAR PRIMARY KEY,
    service VARCHAR NOT NULL,
    period VARCHAR NOT NULL,
    limit_usd DOUBLE NOT NULL,
    alert_at_pct DOUBLE NOT NULL,
    created_at TIMESTAMP NOT NULL,
    updated_at TIMESTAMP NOT NULL
  )`,

  `CREATE TABLE IF NOT EXISTS import_state (
    source VARCHAR PRIMARY KEY,
    last_file VARCHAR,
    last_offset BIGINT DEFAULT 0,
    last_time TIMESTAMP,
    updated_at TIMESTAMP NOT NULL
  )`
]