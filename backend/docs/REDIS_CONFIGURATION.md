# Redis Configuration Guide

This document provides comprehensive Redis configuration instructions for the EVOKZ platform, specifically for rate limiting and caching operations.

## Overview

Redis is used for:
- **Rate Limiting**: OAuth callbacks, authentication, API endpoints
- **Caching**: Generation results, brand memory, user sessions
- **Job Queues**: Background job processing with BullMQ
- **State Management**: Distributed session state across instances

## Installation

### Docker (Recommended for Development)

```bash
docker run -d \
  --name evokz-redis \
  -p 6379:6379 \
  -v redis-data:/data \
  redis:7-alpine \
  redis-server --appendonly yes
```

### Docker Compose

```yaml
services:
  redis:
    image: redis:7-alpine
    ports:
      - "6379:6379"
    volumes:
      - redis-data:/data
    command: redis-server --appendonly yes
    healthcheck:
      test: ["CMD", "redis-cli", "ping"]
      interval: 10s
      timeout: 5s
      retries: 5

volumes:
  redis-data:
```

### Production Installation (Linux)

```bash
# Ubuntu/Debian
sudo apt-get update
sudo apt-get install redis-server

# Start service
sudo systemctl start redis-server
sudo systemctl enable redis-server

# Verify
redis-cli ping
# Output: PONG
```

## Environment Configuration

### Development Environment

```bash
# .env.development
REDIS_URL=redis://localhost:6379/0
```

### Production Environment (Render/Heroku)

```bash
# .env.production
REDIS_URL=redis://:password@host:port/0
```

**Redis Cloud/Upstash:**
```bash
REDIS_URL=redis://:default:password@host:12345
```

### Environment Variables Summary

| Variable | Example | Description |
|----------|---------|-------------|
| REDIS_URL | redis://localhost:6379/0 | Connection string |
| | redis://:pass@host:port/0 | With authentication |
| | redis-sentinel://host1:26379 | Sentinel mode |

## Connection String Format

```
redis://[:password@]host[:port][/database]
```

**Examples:**
```
redis://localhost:6379/0                    # Default
redis://:mypassword@redis.example.com:6380  # With auth
redis://redis-cluster.internal:6379/1       # Cluster node
```

## Rate Limiting Configuration

### OAuth Rate Limiter (Issue #9)

**Configuration:**
- Window: 15 minutes
- Max: 10 requests per IP
- Key prefix: `rl:oauth:`

**Redis Key Pattern:**
```
rl:oauth:{clientIpAddress}
```

**Example Keys:**
```
rl:oauth:192.168.1.100
rl:oauth:10.0.0.50
```

**Memory Estimate:**
- Per IP: ~100 bytes
- 1000 IPs: ~100KB
- Auto-cleanup: After 15-minute TTL

### Authentication Rate Limiter

**Configuration:**
- Window: 15 minutes
- Max: 30 requests per IP
- Key prefix: `rl:auth:`

### Other Rate Limiters

| Limiter | Window | Max | Prefix | Use Case |
|---------|--------|-----|--------|----------|
| Auth | 15 min | 30 | rl:auth: | Login attempts |
| OAuth | 15 min | 10 | rl:oauth: | OAuth callbacks |
| Generate | 1 min | 10 | rl:generate: | Content generation |
| Sync | 1 min | 20 | rl:sync: | Sheet synchronization |
| Webhook | 1 min | 60 | rl:webhook: | Inbound webhooks |

## Redis Data Structures Used

### Rate Limiting

**Type**: String (Counter)
```
Key: rl:oauth:192.168.1.100
Value: 5
TTL: 900 seconds (15 minutes)
```

**Operations:**
- `INCR key` - Increment counter
- `EXPIRE key 900` - Set 15-minute TTL
- `GET key` - Read current count

### Caching

**Type**: Hash
```
Key: cache:generation:clientId:contentId
Value: { status, posters, timestamp, ... }
TTL: Variable
```

### Job Queues

**Type**: Lists/Sets
```
Key: bull:jobName:1 (waiting jobs)
Key: bull:jobName:2 (active jobs)
Key: bull:jobName:3 (completed jobs)
```

## Redis Monitoring

### Health Check

```bash
# Test connection
redis-cli ping
# Output: PONG

# Get server info
redis-cli info server

# Check memory usage
redis-cli info memory

# List all keys
redis-cli keys "*"

# Monitor rate limit keys
redis-cli keys "rl:*"
```

### Monitoring Dashboard

**Using Redis CLI:**
```bash
# Monitor all commands in real-time
redis-cli monitor

# Watch rate limit operations
redis-cli --pattern "rl:*" monitor
```

**Using Redis Insight (UI):**
1. Download: https://redis.com/redis-insight/
2. Connect to Redis instance
3. View keys, memory, commands in real-time

## Performance Tuning

### Recommended Redis Configuration

```conf
# /etc/redis/redis.conf (Linux)

# Memory Management
maxmemory 512mb
maxmemory-policy allkeys-lru

# Persistence (optional for rate limiting)
save 900 1
save 300 10
save 60 10000
appendonly yes
appendfsync everysec

# Networking
bind 127.0.0.1 ::1
port 6379

# Performance
databases 16
tcp-backlog 511
timeout 0
tcp-keepalive 300
```

### Docker Redis with Optimization

```dockerfile
FROM redis:7-alpine

RUN redis-server --help > /dev/null

COPY redis.conf /usr/local/etc/redis/redis.conf

CMD ["redis-server", "/usr/local/etc/redis/redis.conf"]
```

## Security

### Authentication

```bash
# Set password in redis.conf
requirepass mySecurePassword123!

# Or in connection string
redis://:mySecurePassword123!@localhost:6379
```

### Network Security

```bash
# Bind to specific interface only
bind 127.0.0.1

# Use SSL/TLS in production
redis-server --tls-port 6380 \
  --cert /path/to/cert.pem \
  --key /path/to/key.pem \
  --cacert /path/to/ca.pem
```

### Redis ACL (Redis 6+)

```conf
# /etc/redis/redis.conf

user default on >password ~* &* +@all
user ratelimit on >ratelimit_pass ~rl:* &* +@fast +@connection
user cache on >cache_pass ~cache:* &* +@fast
user queue on >queue_pass ~bull:* &* +@all
```

## Troubleshooting

### Connection Issues

```bash
# Test connection
redis-cli -h <host> -p <port> ping

# With authentication
redis-cli -h <host> -p <port> -a <password> ping

# Verbose output
redis-cli -h <host> -p <port> -v ping
```

### Memory Issues

```bash
# Check memory usage
redis-cli info memory

# Get key size statistics
redis-cli --bigkeys

# Find large keys
redis-cli --scan --pattern "rl:*" | while read key; do
  size=$(redis-cli debug object $key | grep serializedlength | awk '{print $2}')
  echo "$key: $size bytes"
done
```

### Rate Limit Debugging

```bash
# Check rate limit keys
redis-cli keys "rl:oauth:*"

# Get current count for IP
redis-cli get "rl:oauth:192.168.1.100"

# Check TTL
redis-cli ttl "rl:oauth:192.168.1.100"

# Clear rate limit for testing
redis-cli del "rl:oauth:192.168.1.100"
```

## Persistence

### Backup Strategy

```bash
# Manual backup
redis-cli --rdb /path/to/backup.rdb

# Automated backup (Linux cron)
0 2 * * * redis-cli --rdb /backups/redis-$(date +\%Y\%m\%d).rdb

# Docker volume backup
docker exec evokz-redis redis-cli --rdb /data/backup.rdb
docker cp evokz-redis:/data/backup.rdb ./redis-backup.rdb
```

### Restore from Backup

```bash
# Stop Redis
redis-cli shutdown

# Replace dump.rdb
cp backup.rdb /var/lib/redis/dump.rdb

# Start Redis
redis-server
```

## Migration to Production

### Pre-Migration Checklist

- [ ] Redis instance deployed and tested
- [ ] REDIS_URL environment variable set
- [ ] Connection verified with `redis-cli ping`
- [ ] Memory capacity sufficient (512MB minimum)
- [ ] Backups configured
- [ ] Monitoring alerts set up
- [ ] Fallback plan documented

### Deployment Steps

```bash
# 1. Set environment variable
export REDIS_URL=redis://<password>@<host>:<port>/0

# 2. Deploy application
npm run build
npm start

# 3. Test rate limiting
curl "http://localhost:3000/clients/oauth/google/callback?code=test&state=test"

# 4. Monitor logs
docker logs -f evokz-api

# 5. Verify Redis activity
redis-cli keys "rl:*"
```

## Monitoring and Alerts

### Key Metrics

```bash
# Memory usage
redis-cli info memory | grep used_memory_human

# Commands per second
redis-cli info stats | grep instantaneous_ops_per_sec

# Connected clients
redis-cli info clients | grep connected_clients

# Rate limit hit rate
redis-cli keys "rl:*" | wc -l
```

### Alert Thresholds

| Metric | Warning | Critical |
|--------|---------|----------|
| Memory Usage | 70% | 90% |
| Evictions/min | > 100 | > 1000 |
| Replication Lag | > 10s | > 60s |
| Command Latency | > 100ms | > 1000ms |

## References

- Redis Documentation: https://redis.io/documentation
- Redis Persistence: https://redis.io/topics/persistence
- Redis Security: https://redis.io/topics/security
- express-rate-limit: https://github.com/nfriedly/express-rate-limit
- Redis Rate Limiting: https://redis.io/clients/nodejs/
