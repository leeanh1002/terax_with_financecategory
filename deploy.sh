#!/bin/bash
# ==============================================================================
# SCRIPT DEPLOY UNG DUNG DEV TRONG K8S
# ==============================================================================
# Buoc 1: Build lai Docker Image tu code moi trong /opt/app/dev/crc_app
# Buoc 2: Khoi dong lai Pod trong K8s (crc-dev-deployment)
# ==============================================================================
set -e

export KUBECONFIG="/home/terax/.kube/config"

RED='\033[0;31m'
GREEN='\033[0;32m'
BLUE='\033[0;34m'
NC='\033[0m'

echo -e "${BLUE}==================================================================${NC}"
echo -e "${BLUE}  🚀 TRIEN KHAI DEV CODE MOI LEN KUBERNETES (crc-dev-deployment)  ${NC}"
echo -e "${BLUE}==================================================================${NC}"

echo -e "\n📦 ${BLUE}[Buoc 1/2] Build lai Docker Image tu code moi...${NC}"
docker build -t crc-dev-app:latest /opt/app/dev/crc_app

echo -e "\n🚀 ${BLUE}[Buoc 2/2] Khoi dong lai Pod trong K8s...${NC}"
kubectl rollout restart deployment/crc-dev-deployment
kubectl rollout status deployment/crc-dev-deployment

echo -e "\n${GREEN}✅ HOAN TAT: Da build image crc-dev-app:latest va rollout restart deployment/crc-dev-deployment thanh cong!${NC}"
