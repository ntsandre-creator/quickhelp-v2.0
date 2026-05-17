# QuickHelp v2 - Production Deployment Guide

**Version:** 1.0.0  
**Date:** May 12, 2026  
**Status:** ✅ Production Ready

---

## Table of Contents

1. [Pre-Deployment Checklist](#pre-deployment-checklist)
2. [Infrastructure Setup](#infrastructure-setup)
3. [Deployment Process](#deployment-process)
4. [Monitoring & Observability](#monitoring--observability)
5. [Scaling & Performance](#scaling--performance)
6. [Disaster Recovery](#disaster-recovery)
7. [Security Hardening](#security-hardening)
8. [Troubleshooting](#troubleshooting)

---

## Pre-Deployment Checklist

### Infrastructure Requirements

- [ ] Kubernetes cluster (v1.24+) with 3+ nodes
- [ ] PostgreSQL 15+ database
- [ ] Redis 7+ cache
- [ ] Docker registry access
- [ ] Load balancer (AWS ELB, GCP LB, or Nginx Ingress)
- [ ] SSL/TLS certificates
- [ ] Domain name configured

### Resource Requirements

**Per Node:**
- CPU: 4+ cores
- Memory: 16+ GB
- Storage: 100+ GB SSD

**Cluster Total (Minimum):**
- 3 nodes × 4 cores = 12 cores
- 3 nodes × 16 GB = 48 GB RAM
- 3 nodes × 100 GB = 300 GB storage

### Software Prerequisites

```bash
# Required tools
kubectl >= 1.24
docker >= 20.10
helm >= 3.10
git >= 2.30

# Optional but recommended
kustomize >= 4.5
kubectx >= 0.9
k9s >= 0.26
```

### Credentials & Secrets

Prepare the following before deployment:

- [ ] JWT secret key (min 32 chars)
- [ ] Session secret key (min 32 chars)
- [ ] Encryption key (min 32 chars)
- [ ] Database password
- [ ] Redis password
- [ ] Lightning Network API key
- [ ] Sentry DSN (error tracking)
- [ ] SendGrid API key (email)
- [ ] SSL/TLS certificates

---

## Infrastructure Setup

### 1. Kubernetes Cluster Setup

#### AWS EKS

```bash
# Create EKS cluster
eksctl create cluster \
  --name quickhelp-prod \
  --region us-east-1 \
  --nodegroup-name workers \
  --node-type t3.xlarge \
  --nodes 3 \
  --nodes-min 3 \
  --nodes-max 10 \
  --enable-ssm \
  --enable-logging

# Configure kubectl
aws eks update-kubeconfig \
  --name quickhelp-prod \
  --region us-east-1
```

#### GKE

```bash
# Create GKE cluster
gcloud container clusters create quickhelp-prod \
  --zone us-central1-a \
  --num-nodes 3 \
  --machine-type n1-standard-4 \
  --enable-autoscaling \
  --min-nodes 3 \
  --max-nodes 10 \
  --enable-stackdriver-kubernetes

# Get credentials
gcloud container clusters get-credentials quickhelp-prod \
  --zone us-central1-a
```

#### DigitalOcean DOKS

```bash
# Create DOKS cluster
doctl kubernetes cluster create quickhelp-prod \
  --region nyc3 \
  --node-pool "name=workers;size=s-4vcpu-8gb;count=3;auto-scale=true;min-nodes=3;max-nodes=10"

# Get credentials
doctl kubernetes cluster kubeconfig save quickhelp-prod
```

### 2. Storage Setup

#### PostgreSQL

```bash
# Create RDS instance (AWS)
aws rds create-db-instance \
  --db-instance-identifier quickhelp-prod \
  --db-instance-class db.r5.xlarge \
  --engine postgres \
  --engine-version 15.2 \
  --allocated-storage 100 \
  --storage-type gp3 \
  --multi-az \
  --backup-retention-period 30 \
  --enable-encryption \
  --storage-encrypted

# Or use managed PostgreSQL in cluster
helm repo add bitnami https://charts.bitnami.com/bitnami
helm install postgres bitnami/postgresql \
  --namespace quickhelp \
  --set auth.password=secure_password \
  --set primary.persistence.size=100Gi
```

#### Redis

```bash
# Create ElastiCache (AWS)
aws elasticache create-cache-cluster \
  --cache-cluster-id quickhelp-redis \
  --cache-node-type cache.r5.xlarge \
  --engine redis \
  --engine-version 7.0 \
  --num-cache-nodes 1 \
  --automatic-failover-enabled

# Or use managed Redis in cluster
helm install redis bitnami/redis \
  --namespace quickhelp \
  --set auth.password=secure_password \
  --set replica.replicaCount=2
```

### 3. Load Balancer & Ingress

```bash
# Install Nginx Ingress Controller
helm repo add ingress-nginx https://kubernetes.github.io/ingress-nginx
helm install nginx-ingress ingress-nginx/ingress-nginx \
  --namespace ingress-nginx \
  --create-namespace \
  --set controller.service.type=LoadBalancer

# Or use AWS ALB Ingress Controller
helm repo add eks https://aws.github.io/eks-charts
helm install aws-load-balancer-controller eks/aws-load-balancer-controller \
  --namespace kube-system
```

### 4. SSL/TLS Certificates

```bash
# Install cert-manager
helm repo add jetstack https://charts.jetstack.io
helm install cert-manager jetstack/cert-manager \
  --namespace cert-manager \
  --create-namespace \
  --set installCRDs=true

# Create Let's Encrypt issuer
cat <<EOF | kubectl apply -f -
apiVersion: cert-manager.io/v1
kind: ClusterIssuer
metadata:
  name: letsencrypt-prod
spec:
  acme:
    server: https://acme-v02.api.letsencrypt.org/directory
    email: admin@quickhelp.io
    privateKeySecretRef:
      name: letsencrypt-prod
    solvers:
    - http01:
        ingress:
          class: nginx
EOF
```

---

## Deployment Process

### Step 1: Clone Repository

```bash
git clone https://github.com/quickhelp/quickhelp-v2.git
cd quickhelp-v2
git checkout main
```

### Step 2: Configure Environment

```bash
# Copy and edit production config
cp .env.production .env.prod.local

# Edit with your values
nano .env.prod.local

# Required secrets
export JWT_SECRET="your_jwt_secret_min_32_chars"
export SESSION_SECRET="your_session_secret_min_32_chars"
export ENCRYPTION_KEY="your_encryption_key_min_32_chars"
export DATABASE_URL="postgresql://user:pass@host:5432/db"
export REDIS_URL="redis://user:pass@host:6379"
```

### Step 3: Build & Push Docker Image

```bash
# Build Docker image
docker build -f Dockerfile.prod -t quickhelp/backend:1.0.0 .

# Tag for registry
docker tag quickhelp/backend:1.0.0 \
  registry.example.com/quickhelp/backend:1.0.0

# Push to registry
docker push registry.example.com/quickhelp/backend:1.0.0
```

### Step 4: Deploy to Kubernetes

```bash
# Run automated deployment
./deploy-production.sh

# Or manual deployment
kubectl create namespace quickhelp
kubectl apply -f k8s-deployment.yaml
kubectl apply -f monitoring-setup.yaml

# Wait for deployment
kubectl rollout status deployment/quickhelp-backend -n quickhelp
```

### Step 5: Database Migrations

```bash
# Run database migrations
kubectl exec -it deployment/quickhelp-backend -n quickhelp -- \
  npm run db:migrate

# Seed initial data (optional)
kubectl exec -it deployment/quickhelp-backend -n quickhelp -- \
  npm run db:seed
```

### Step 6: Verify Deployment

```bash
# Check pod status
kubectl get pods -n quickhelp

# Check service status
kubectl get svc -n quickhelp

# Check logs
kubectl logs -f deployment/quickhelp-backend -n quickhelp

# Test health endpoint
kubectl port-forward svc/quickhelp-backend 3000:80 -n quickhelp
curl http://localhost:3000/health
```

---

## Monitoring & Observability

### Prometheus Metrics

**Key Metrics to Monitor:**

```
# API Performance
quickhelp_http_requests_total
quickhelp_http_request_duration_seconds
quickhelp_http_request_size_bytes
quickhelp_http_response_size_bytes

# CRDT Sync
quickhelp_crdt_sync_total
quickhelp_crdt_conflicts_total
quickhelp_crdt_sync_duration_seconds

# Mesh Networking
quickhelp_mesh_peers_connected
quickhelp_mesh_routing_failures_total
quickhelp_mesh_route_latency_seconds

# Signal Protocol
quickhelp_signal_sessions_active
quickhelp_signal_errors_total
quickhelp_signal_encryption_duration_seconds

# Payments
quickhelp_payments_total
quickhelp_payments_failures_total
quickhelp_escrow_active_count

# Database
quickhelp_db_pool_active_connections
quickhelp_db_query_duration_seconds
quickhelp_db_connection_errors_total

# Cache
quickhelp_cache_hits_total
quickhelp_cache_misses_total
quickhelp_cache_evictions_total
```

### Logging

**Log Levels:**
- ERROR: Critical issues requiring immediate attention
- WARN: Potential issues or degraded performance
- INFO: Normal operational events
- DEBUG: Detailed diagnostic information

**Log Aggregation:**

```bash
# View logs in real-time
kubectl logs -f deployment/quickhelp-backend -n quickhelp

# View logs from specific pod
kubectl logs pod/quickhelp-backend-xyz -n quickhelp

# View logs with timestamps
kubectl logs deployment/quickhelp-backend -n quickhelp --timestamps=true

# Stream logs to file
kubectl logs -f deployment/quickhelp-backend -n quickhelp > app.log
```

### Alerting

**Critical Alerts:**
- High CPU/Memory usage
- Database connection pool exhausted
- Payment processing failures
- Mesh routing failures
- Signal protocol errors
- Pod restart loops

**Warning Alerts:**
- High latency (>1s)
- Sync conflict rate spike
- Cache hit rate drop
- Error rate increase

---

## Scaling & Performance

### Horizontal Scaling

```bash
# Manual scaling
kubectl scale deployment quickhelp-backend --replicas=5 -n quickhelp

# Autoscaling
kubectl autoscale deployment quickhelp-backend \
  --min=3 \
  --max=10 \
  --cpu-percent=70 \
  -n quickhelp
```

### Performance Tuning

```bash
# Update resource requests
kubectl set resources deployment quickhelp-backend \
  --requests=cpu=500m,memory=512Mi \
  --limits=cpu=2000m,memory=2Gi \
  -n quickhelp

# Update pod disruption budget
kubectl apply -f - <<EOF
apiVersion: policy/v1
kind: PodDisruptionBudget
metadata:
  name: quickhelp-backend-pdb
  namespace: quickhelp
spec:
  minAvailable: 2
  selector:
    matchLabels:
      app: quickhelp-backend
EOF
```

### Database Optimization

```bash
# Create indexes
kubectl exec -it deployment/quickhelp-backend -n quickhelp -- \
  npm run db:index

# Analyze query performance
kubectl exec -it deployment/quickhelp-backend -n quickhelp -- \
  npm run db:analyze

# Vacuum database
kubectl exec -it postgres-0 -n quickhelp -- \
  psql -U quickhelp -d quickhelp_prod -c "VACUUM ANALYZE;"
```

---

## Disaster Recovery

### Backup Strategy

```bash
# Enable automated backups
kubectl patch statefulset postgres -n quickhelp \
  -p '{"spec":{"template":{"spec":{"containers":[{"name":"postgres","env":[{"name":"BACKUP_ENABLED","value":"true"}]}]}}}}'

# Manual backup
kubectl exec -it postgres-0 -n quickhelp -- \
  pg_dump -U quickhelp quickhelp_prod > backup.sql

# Backup to S3
kubectl exec -it postgres-0 -n quickhelp -- \
  pg_dump -U quickhelp quickhelp_prod | \
  aws s3 cp - s3://quickhelp-backups/backup-$(date +%Y%m%d-%H%M%S).sql
```

### Restore Procedure

```bash
# Restore from backup
kubectl exec -it postgres-0 -n quickhelp -- \
  psql -U quickhelp quickhelp_prod < backup.sql

# Verify restore
kubectl exec -it postgres-0 -n quickhelp -- \
  psql -U quickhelp -d quickhelp_prod -c "SELECT COUNT(*) FROM users;"
```

### Failover Procedure

```bash
# For database failover
kubectl delete pod postgres-0 -n quickhelp
# StatefulSet will automatically create new pod

# For application failover
kubectl delete pod quickhelp-backend-xyz -n quickhelp
# Deployment will automatically create replacement

# For complete cluster failure
# 1. Restore from backup
# 2. Redeploy application
# 3. Verify data integrity
# 4. Update DNS to new cluster
```

---

## Security Hardening

### Network Security

```bash
# Apply network policies
kubectl apply -f - <<EOF
apiVersion: networking.k8s.io/v1
kind: NetworkPolicy
metadata:
  name: quickhelp-network-policy
  namespace: quickhelp
spec:
  podSelector: {}
  policyTypes:
  - Ingress
  - Egress
  ingress:
  - from:
    - namespaceSelector:
        matchLabels:
          name: quickhelp
  egress:
  - to:
    - namespaceSelector:
        matchLabels:
          name: quickhelp
EOF
```

### RBAC Configuration

```bash
# Create service account
kubectl create serviceaccount quickhelp-app -n quickhelp

# Create role
kubectl create role quickhelp-role \
  --verb=get,list,watch \
  --resource=pods,services \
  -n quickhelp

# Bind role to service account
kubectl create rolebinding quickhelp-binding \
  --role=quickhelp-role \
  --serviceaccount=quickhelp:quickhelp-app \
  -n quickhelp
```

### Secrets Management

```bash
# Create secrets
kubectl create secret generic quickhelp-secrets \
  --from-literal=jwt-secret=$JWT_SECRET \
  --from-literal=session-secret=$SESSION_SECRET \
  --from-literal=encryption-key=$ENCRYPTION_KEY \
  -n quickhelp

# Verify secrets (don't display values)
kubectl get secrets -n quickhelp

# Rotate secrets
kubectl delete secret quickhelp-secrets -n quickhelp
kubectl create secret generic quickhelp-secrets \
  --from-literal=jwt-secret=$NEW_JWT_SECRET \
  --from-literal=session-secret=$NEW_SESSION_SECRET \
  --from-literal=encryption-key=$NEW_ENCRYPTION_KEY \
  -n quickhelp
```

### Pod Security

```bash
# Apply pod security policy
kubectl apply -f - <<EOF
apiVersion: policy/v1beta1
kind: PodSecurityPolicy
metadata:
  name: quickhelp-psp
spec:
  privileged: false
  allowPrivilegeEscalation: false
  requiredDropCapabilities:
  - ALL
  volumes:
  - 'configMap'
  - 'emptyDir'
  - 'projected'
  - 'secret'
  - 'downwardAPI'
  - 'persistentVolumeClaim'
  hostNetwork: false
  hostIPC: false
  hostPID: false
  runAsUser:
    rule: 'MustRunAsNonRoot'
  seLinux:
    rule: 'MustRunAs'
    seLinuxOptions:
      level: "s0:c123,c456"
  fsGroup:
    rule: 'MustRunAs'
    ranges:
    - min: 1
      max: 65535
  readOnlyRootFilesystem: false
EOF
```

---

## Troubleshooting

### Common Issues

#### Pod Crashes

```bash
# Check pod logs
kubectl logs pod/quickhelp-backend-xyz -n quickhelp

# Check previous logs (if crashed)
kubectl logs pod/quickhelp-backend-xyz -n quickhelp --previous

# Describe pod for events
kubectl describe pod quickhelp-backend-xyz -n quickhelp

# Check resource limits
kubectl top pod quickhelp-backend-xyz -n quickhelp
```

#### Database Connection Issues

```bash
# Test database connectivity
kubectl exec -it deployment/quickhelp-backend -n quickhelp -- \
  psql $DATABASE_URL -c "SELECT 1;"

# Check connection pool
kubectl exec -it deployment/quickhelp-backend -n quickhelp -- \
  npm run db:pool-status

# Increase pool size
kubectl set env deployment/quickhelp-backend \
  DATABASE_POOL_SIZE=30 \
  -n quickhelp
```

#### High Memory Usage

```bash
# Check memory usage
kubectl top pods -n quickhelp

# Check for memory leaks
kubectl exec -it deployment/quickhelp-backend -n quickhelp -- \
  npm run debug:memory

# Restart pod
kubectl rollout restart deployment/quickhelp-backend -n quickhelp
```

#### Network Issues

```bash
# Test DNS
kubectl exec -it deployment/quickhelp-backend -n quickhelp -- \
  nslookup postgres

# Test connectivity
kubectl exec -it deployment/quickhelp-backend -n quickhelp -- \
  curl http://postgres:5432

# Check network policies
kubectl get networkpolicies -n quickhelp
```

### Performance Debugging

```bash
# Enable debug logging
kubectl set env deployment/quickhelp-backend \
  LOG_LEVEL=debug \
  -n quickhelp

# Profile application
kubectl exec -it deployment/quickhelp-backend -n quickhelp -- \
  npm run profile

# Check slow queries
kubectl exec -it postgres-0 -n quickhelp -- \
  psql -U quickhelp -d quickhelp_prod -c \
  "SELECT query, mean_time FROM pg_stat_statements ORDER BY mean_time DESC LIMIT 10;"
```

---

## Post-Deployment Verification

### Health Checks

```bash
# API health
curl http://quickhelp-backend/health

# Database health
curl http://quickhelp-backend/health/db

# Cache health
curl http://quickhelp-backend/health/cache

# Mesh network health
curl http://quickhelp-backend/health/mesh

# Signal protocol health
curl http://quickhelp-backend/health/signal

# Payments health
curl http://quickhelp-backend/health/payments
```

### Performance Baseline

```
Expected Performance Metrics:
- API Response Time: <100ms (p95)
- Database Query Time: <50ms (p95)
- Cache Hit Rate: >90%
- Error Rate: <0.1%
- Uptime: >99.95%
```

### Integration Tests

```bash
# Run smoke tests
npm run test:smoke

# Run integration tests
npm run test:integration

# Run load tests
npm run test:load

# Run security tests
npm run test:security
```

---

## Maintenance & Updates

### Regular Tasks

- [ ] Monitor logs daily
- [ ] Check metrics weekly
- [ ] Review alerts weekly
- [ ] Backup database daily
- [ ] Update dependencies monthly
- [ ] Security patches immediately
- [ ] Performance optimization quarterly

### Update Procedure

```bash
# 1. Create backup
kubectl exec -it postgres-0 -n quickhelp -- \
  pg_dump -U quickhelp quickhelp_prod > backup-pre-update.sql

# 2. Update image
docker build -f Dockerfile.prod -t quickhelp/backend:1.1.0 .
docker push quickhelp/backend:1.1.0

# 3. Update deployment
kubectl set image deployment/quickhelp-backend \
  backend=quickhelp/backend:1.1.0 \
  -n quickhelp

# 4. Monitor rollout
kubectl rollout status deployment/quickhelp-backend -n quickhelp

# 5. Verify
curl http://quickhelp-backend/health
```

---

## Support & Documentation

- **Documentation:** https://docs.quickhelp.io
- **API Reference:** https://api.quickhelp.io/docs
- **Status Page:** https://status.quickhelp.io
- **Support Email:** support@quickhelp.io
- **Emergency Hotline:** +1-555-QUICKHELP

---

**Deployment Status:** ✅ Production Ready  
**Last Updated:** May 12, 2026  
**Version:** 1.0.0
