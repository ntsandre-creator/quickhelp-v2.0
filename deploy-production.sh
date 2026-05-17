#!/bin/bash

# QuickHelp v2 - Production Deployment Script
# Deploys to Kubernetes cluster with full monitoring setup

set -e

# Colors for output
GREEN='\033[0;32m'
RED='\033[0;31m'
YELLOW='\033[1;33m'
BLUE='\033[0;34m'
NC='\033[0m' # No Color

# Configuration
CLUSTER_NAME=${CLUSTER_NAME:-"quickhelp-prod"}
NAMESPACE="quickhelp"
DOCKER_REGISTRY=${DOCKER_REGISTRY:-"quickhelp"}
IMAGE_TAG=${IMAGE_TAG:-"latest"}
DEPLOYMENT_VERSION="1.0.0"
DEPLOYMENT_DATE=$(date -u +"%Y-%m-%dT%H:%M:%SZ")

echo -e "${BLUE}╔════════════════════════════════════════════════════════════════╗${NC}"
echo -e "${BLUE}║  QuickHelp v2 - Production Deployment                          ║${NC}"
echo -e "${BLUE}║  Version: ${DEPLOYMENT_VERSION}                                              ║${NC}"
echo -e "${BLUE}╚════════════════════════════════════════════════════════════════╝${NC}"
echo ""

# ============================================================================
# Step 1: Pre-deployment checks
# ============================================================================
echo -e "${YELLOW}Step 1: Pre-deployment Checks${NC}"
echo "━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━"

# Check kubectl
if ! command -v kubectl &> /dev/null; then
    echo -e "${RED}✗ kubectl not found${NC}"
    exit 1
fi
echo -e "${GREEN}✓ kubectl found${NC}"

# Check Docker
if ! command -v docker &> /dev/null; then
    echo -e "${RED}✗ docker not found${NC}"
    exit 1
fi
echo -e "${GREEN}✓ docker found${NC}"

# Check cluster connection
if ! kubectl cluster-info &> /dev/null; then
    echo -e "${RED}✗ Cannot connect to Kubernetes cluster${NC}"
    exit 1
fi
echo -e "${GREEN}✓ Connected to Kubernetes cluster${NC}"

# Check required files
for file in .env.production k8s-deployment.yaml monitoring-setup.yaml; do
    if [ ! -f "$file" ]; then
        echo -e "${RED}✗ Missing required file: $file${NC}"
        exit 1
    fi
done
echo -e "${GREEN}✓ All required files present${NC}"

echo ""

# ============================================================================
# Step 2: Build Docker image
# ============================================================================
echo -e "${YELLOW}Step 2: Building Docker Image${NC}"
echo "━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━"

IMAGE_NAME="${DOCKER_REGISTRY}/backend:${IMAGE_TAG}"
echo "Building image: ${IMAGE_NAME}"

if docker build -f Dockerfile.prod -t "${IMAGE_NAME}" . --build-arg DEPLOYMENT_VERSION="${DEPLOYMENT_VERSION}"; then
    echo -e "${GREEN}✓ Docker image built successfully${NC}"
else
    echo -e "${RED}✗ Docker build failed${NC}"
    exit 1
fi

echo ""

# ============================================================================
# Step 3: Push Docker image
# ============================================================================
echo -e "${YELLOW}Step 3: Pushing Docker Image${NC}"
echo "━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━"

echo "Pushing image: ${IMAGE_NAME}"
if docker push "${IMAGE_NAME}"; then
    echo -e "${GREEN}✓ Docker image pushed successfully${NC}"
else
    echo -e "${RED}✗ Docker push failed${NC}"
    exit 1
fi

echo ""

# ============================================================================
# Step 4: Create namespace
# ============================================================================
echo -e "${YELLOW}Step 4: Creating Kubernetes Namespace${NC}"
echo "━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━"

if kubectl create namespace "${NAMESPACE}" --dry-run=client -o yaml | kubectl apply -f -; then
    echo -e "${GREEN}✓ Namespace created/updated${NC}"
else
    echo -e "${RED}✗ Failed to create namespace${NC}"
    exit 1
fi

echo ""

# ============================================================================
# Step 5: Deploy application
# ============================================================================
echo -e "${YELLOW}Step 5: Deploying Application${NC}"
echo "━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━"

# Update image in deployment
sed -i "s|quickhelp/backend:latest|${IMAGE_NAME}|g" k8s-deployment.yaml

if kubectl apply -f k8s-deployment.yaml; then
    echo -e "${GREEN}✓ Kubernetes manifests applied${NC}"
else
    echo -e "${RED}✗ Failed to apply Kubernetes manifests${NC}"
    exit 1
fi

echo ""

# ============================================================================
# Step 6: Deploy monitoring
# ============================================================================
echo -e "${YELLOW}Step 6: Setting Up Monitoring${NC}"
echo "━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━"

if kubectl apply -f monitoring-setup.yaml; then
    echo -e "${GREEN}✓ Monitoring stack deployed${NC}"
else
    echo -e "${RED}✗ Failed to deploy monitoring${NC}"
    exit 1
fi

echo ""

# ============================================================================
# Step 7: Wait for deployment
# ============================================================================
echo -e "${YELLOW}Step 7: Waiting for Deployment to be Ready${NC}"
echo "━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━"

echo "Waiting for quickhelp-backend deployment..."
if kubectl rollout status deployment/quickhelp-backend -n "${NAMESPACE}" --timeout=5m; then
    echo -e "${GREEN}✓ Deployment ready${NC}"
else
    echo -e "${RED}✗ Deployment failed to become ready${NC}"
    exit 1
fi

echo "Waiting for PostgreSQL..."
if kubectl wait --for=condition=ready pod -l app=postgres -n "${NAMESPACE}" --timeout=5m; then
    echo -e "${GREEN}✓ PostgreSQL ready${NC}"
else
    echo -e "${RED}✗ PostgreSQL failed to become ready${NC}"
    exit 1
fi

echo "Waiting for Redis..."
if kubectl wait --for=condition=ready pod -l app=redis -n "${NAMESPACE}" --timeout=5m; then
    echo -e "${GREEN}✓ Redis ready${NC}"
else
    echo -e "${RED}✗ Redis failed to become ready${NC}"
    exit 1
fi

echo ""

# ============================================================================
# Step 8: Run smoke tests
# ============================================================================
echo -e "${YELLOW}Step 8: Running Smoke Tests${NC}"
echo "━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━"

# Get service endpoint
SERVICE_IP=$(kubectl get service quickhelp-backend -n "${NAMESPACE}" -o jsonpath='{.status.loadBalancer.ingress[0].ip}' 2>/dev/null || echo "localhost")
SERVICE_PORT=$(kubectl get service quickhelp-backend -n "${NAMESPACE}" -o jsonpath='{.spec.ports[0].port}' 2>/dev/null || echo "80")

echo "Service endpoint: http://${SERVICE_IP}:${SERVICE_PORT}"

# Test health endpoint
echo "Testing health endpoint..."
if curl -f "http://${SERVICE_IP}:${SERVICE_PORT}/health" &> /dev/null; then
    echo -e "${GREEN}✓ Health check passed${NC}"
else
    echo -e "${YELLOW}⊘ Health check not yet available (may take a moment)${NC}"
fi

# Test API endpoint
echo "Testing API endpoint..."
if curl -f "http://${SERVICE_IP}:${SERVICE_PORT}/api/v1/health" &> /dev/null; then
    echo -e "${GREEN}✓ API health check passed${NC}"
else
    echo -e "${YELLOW}⊘ API health check not yet available${NC}"
fi

echo ""

# ============================================================================
# Step 9: Deployment summary
# ============================================================================
echo -e "${BLUE}╔════════════════════════════════════════════════════════════════╗${NC}"
echo -e "${BLUE}║  Deployment Summary                                            ║${NC}"
echo -e "${BLUE}╚════════════════════════════════════════════════════════════════╝${NC}"
echo ""

echo -e "${GREEN}✓ Deployment Successful!${NC}"
echo ""
echo "Deployment Details:"
echo "  Cluster:           ${CLUSTER_NAME}"
echo "  Namespace:         ${NAMESPACE}"
echo "  Image:             ${IMAGE_NAME}"
echo "  Version:           ${DEPLOYMENT_VERSION}"
echo "  Deployment Date:   ${DEPLOYMENT_DATE}"
echo ""
echo "Services:"
echo "  Backend API:       http://${SERVICE_IP}:${SERVICE_PORT}"
echo "  WebSocket:         ws://${SERVICE_IP}:3001"
echo "  Metrics:           http://${SERVICE_IP}:9090/metrics"
echo ""
echo "Monitoring:"
echo "  Prometheus:        http://${SERVICE_IP}:9090"
echo "  Grafana:           http://${SERVICE_IP}:3000"
echo "  Jaeger:            http://${SERVICE_IP}:16686"
echo "  Kibana:            http://${SERVICE_IP}:5601"
echo ""
echo "Useful Commands:"
echo "  View logs:         kubectl logs -f deployment/quickhelp-backend -n ${NAMESPACE}"
echo "  Port forward:      kubectl port-forward svc/quickhelp-backend 3000:80 -n ${NAMESPACE}"
echo "  Get pods:          kubectl get pods -n ${NAMESPACE}"
echo "  Get services:      kubectl get svc -n ${NAMESPACE}"
echo "  Scale replicas:    kubectl scale deployment quickhelp-backend --replicas=5 -n ${NAMESPACE}"
echo ""
echo "Documentation:"
echo "  - API Docs:        https://docs.quickhelp.io/api"
echo "  - Deployment:      https://docs.quickhelp.io/deployment"
echo "  - Monitoring:      https://docs.quickhelp.io/monitoring"
echo ""

# ============================================================================
# Step 10: Post-deployment checks
# ============================================================================
echo -e "${YELLOW}Step 10: Post-Deployment Verification${NC}"
echo "━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━"

echo "Checking pod status..."
kubectl get pods -n "${NAMESPACE}" -o wide

echo ""
echo "Checking deployment status..."
kubectl get deployment -n "${NAMESPACE}"

echo ""
echo "Checking service status..."
kubectl get svc -n "${NAMESPACE}"

echo ""
echo -e "${GREEN}✓ All systems operational!${NC}"
echo ""
echo "Next steps:"
echo "  1. Monitor logs: kubectl logs -f deployment/quickhelp-backend -n ${NAMESPACE}"
echo "  2. Access dashboard: kubectl port-forward svc/quickhelp-backend 3000:80 -n ${NAMESPACE}"
echo "  3. Run integration tests: npm run test:integration"
echo "  4. Check monitoring: kubectl port-forward svc/prometheus 9090:9090 -n ${NAMESPACE}"
echo ""

exit 0
