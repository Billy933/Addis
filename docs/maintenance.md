# Hex Support maintenance runbook

## Source and deployment map

- GitLab repository: `https://gitlab.addissystems.et/hex/hex-support.git`.
- Backend and background jobs: `apps/back-end/support/`. Frontend and API proxy: `apps/front-end/support/`.
- Kubernetes manifests: [`deploy/k8s/`](../deploy/k8s/). GitLab workflow: [`.gitlab-ci.yml`](../.gitlab-ci.yml).
- On `addisys-node11`, `/opt/hex-support/build-and-rollout.sh` is the manual build script. The uploaded `/tmp/hex-support-src.tgz` and extracted `/tmp/hex-support-build/hex-support/` were present during inspection. Those paths hold a build snapshot. Use the GitLab repository for source changes and verify an image digest before associating that snapshot with a live release.

| Environment | GitLab branch | Namespace | Image tags | CI kubeconfig |
| --- | --- | --- | --- | --- |
| Dev | `docker-deploy` | `hex-support-dev` | `hex-support-api:dev`, `hex-support-web:dev` | `QA_KUBECONFIG` |
| Production | `main` | `hex-support` | `hex-support-api:prod`, `hex-support-web:prod` | `PROD_KUBECONFIG` |

GitLab validates, builds and pushes to `$TELE_REGISTRY/erprelatedproduct/`, then restarts existing deployments. Live dev images use `swr.et-global-1.ethiotelecom.et/erprelatedproduct/`.

### Verified cluster state on 2026-11-21

The SSH host `196.190.251.201` (`addisys-node11`, node `172.31.0.10`) belongs to the cluster serving dev. The `external`, `externalTLSVerify` and `internal` contexts in `/root/.kube/config` reached the same cluster. It is separate from the RKE2 cluster on `196.188.120.21`.

| Dev component | Deployment and service | Verified state |
| --- | --- | --- |
| API | `hex-support`, container `api` | 2 ready replicas. Service `80` → container `4180`. |
| Web | `hex-support-web`, container `web` | 2 ready replicas. Service `80` → container `4175`. |
| Ingress | `hex-support`, class `nginxnew` | HTTPS configured for `hex-support-dev.hexerp.et`. Traffic goes to the web service, which proxies `/api/` to the API. |
| PostgreSQL | `hex-dev/postgres` | PostgreSQL 16, ready endpoint on `172.31.0.10`. PVC `hex-dev/hex-postgres-pvc`, 15 GiB, `openebs-hostpath`. |

The API and web each had one pod on `172.31.0.10` and one on `172.31.0.11`. Kubernetes readiness and service endpoints were verified. Public HTTPS reachability was untested. The `hex-support` production namespace existed on this cluster and had no application deployments. The cluster targeted by GitLab's `PROD_KUBECONFIG` is still unverified.

## Inspect dev from the server

Run from the root shell on `addisys-node11`. If a bad `KUBECONFIG` export caused `current-context is not set` or `localhost:8080`, run `unset KUBECONFIG` to restore the shell default. The commands below select the verified config explicitly.

```bash
kubectl --kubeconfig=/root/.kube/config config current-context
kubectl --kubeconfig=/root/.kube/config --context=external -n hex-support-dev \
  get deployment,service,ingress,endpointslice
kubectl --kubeconfig=/root/.kube/config --context=external -n hex-support-dev get pods -o wide
```

To see the desired images, pull policies and actual image IDs, run:

```bash
kubectl --kubeconfig=/root/.kube/config --context=external -n hex-support-dev \
  get deployment hex-support hex-support-web \
  -o 'custom-columns=NAME:.metadata.name,IMAGE:.spec.template.spec.containers[*].image,PULL:.spec.template.spec.containers[*].imagePullPolicy'
kubectl --kubeconfig=/root/.kube/config --context=external -n hex-support-dev \
  get pods -l 'app in (hex-support,hex-support-web)' \
  -o 'custom-columns=POD:.metadata.name,NODE:.spec.nodeName,IMAGE_ID:.status.containerStatuses[*].imageID'
```

## Restart and verify dev

These commands change the dev deployment templates and replace the pods. Record the current image IDs before restarting. A restart also reloads environment variables from `hex-support-env` for newly created API pods. To reload only the backend Secret, restart just `deployment/hex-support`.

```bash
kubectl --kubeconfig=/root/.kube/config --context=external -n hex-support-dev \
  rollout restart deployment/hex-support deployment/hex-support-web
kubectl --kubeconfig=/root/.kube/config --context=external -n hex-support-dev \
  rollout status deployment/hex-support --timeout=180s
kubectl --kubeconfig=/root/.kube/config --context=external -n hex-support-dev \
  rollout status deployment/hex-support-web --timeout=180s
```

From a machine with access to the dev ingress, check:

```bash
curl -fsS --max-time 15 https://hex-support-dev.hexerp.et/health/live
curl -fsS --max-time 15 https://hex-support-dev.hexerp.et/api/health/ready
```

The first request checks the web process. The second goes through the web proxy and checks whether the API can query `support.settings` in PostgreSQL. For a release smoke test, also open `/help` and `/internal/sign-in` on the target domain. Recheck pod image IDs and compare them with the intended registry digests. Both dev deployments used `IfNotPresent` during inspection, so restarting with an unchanged tag can reuse a cached image. Use pinned image digests for deterministic releases or ensure reused tags use `imagePullPolicy: Always` in the maintained deployment configuration.

## Production release and restart

1. In GitLab, confirm `validate`, `build-api-prod` and `build-web-prod` succeeded for the intended `main` revision. Use `FORCE_BUILD_ALL=true` when manually running a pipeline that must rebuild both images regardless of changed paths. Capture the digests from the push logs.
2. Obtain the authorized kubeconfig for the cluster GitLab uses through `PROD_KUBECONFIG`. Use the actual file path provided by the cluster administrator. Select the context and inspect both deployments before restarting. Keep kubeconfig contents out of terminal transcripts and tickets.
3. Confirm that both deployment images point to the expected production registry and image tags or digests. If the namespace has no deployments, perform first-time provisioning through the production deployment process. The repository's `deploy/k8s/` files use dev images and the dev hostname. Prepare production-specific configuration for the registry images, Secret, database, ingress host and TLS before applying manifests.
4. Restart both existing deployments only after confirming the target and image references. Wait for both rollouts, compare their running digests with the build, then run the same health checks against the confirmed production domain.

Run the following in Bash with the authorized production kubeconfig. The wrapper rejects an empty or unreadable file path before invoking `kubectl`.

```bash
read -r -p 'Absolute path to the production kubeconfig: ' prod_kubeconfig
prod_kubectl() {
  if [[ "$prod_kubeconfig" != /* || ! -f "$prod_kubeconfig" || ! -r "$prod_kubeconfig" ]]; then
    printf '%s\n' 'A readable production kubeconfig file is required.' >&2
    return 1
  fi
  kubectl --kubeconfig="$prod_kubeconfig" "$@"
}

prod_kubectl config current-context
prod_kubectl -n hex-support get deployment hex-support hex-support-web \
  -o 'custom-columns=NAME:.metadata.name,IMAGE:.spec.template.spec.containers[*].image,PULL:.spec.template.spec.containers[*].imagePullPolicy'
```

After confirming the production target and both deployments in the preceding output, run:

```bash
prod_kubectl -n hex-support rollout restart deployment/hex-support deployment/hex-support-web
prod_kubectl -n hex-support rollout status deployment/hex-support --timeout=180s
prod_kubectl -n hex-support rollout status deployment/hex-support-web --timeout=180s
prod_kubectl -n hex-support get pods -l 'app in (hex-support,hex-support-web)' \
  -o 'custom-columns=POD:.metadata.name,NODE:.spec.nodeName,IMAGE_ID:.status.containerStatuses[*].imageID'
```

If a rollout fails, record events, logs, image IDs and `kubectl rollout history deployment/<name>` for the affected component. A rollback restores the previous pod template. For a reused image tag, redeploy a known-good digest to restore the exact previous build. Review database compatibility before rolling an application back after a schema migration.

## Environment and database

The live dev API loads its environment from Secret `hex-support-dev/hex-support-env`. `DATABASE_URL` points to `postgres.hex-dev.svc.cluster.local:5432/hex_support`. At inspection, `AUTH_DATABASE_URL` was absent, so authentication fell back to `DATABASE_URL`. `MIGRATION_DATABASE_URL` was absent as well. The live dev web has Deployment environment settings including `API_PROXY_TARGET` and `STORAGE_ORIGIN`.

List Secret keys, database service and storage without printing the Secret values:

```bash
kubectl --kubeconfig=/root/.kube/config --context=external -n hex-support-dev \
  get secret hex-support-env \
  -o go-template='{{range $key, $value := .data}}{{printf "%s\n" $key}}{{end}}'
kubectl --kubeconfig=/root/.kube/config --context=external -n hex-dev get svc postgres
kubectl --kubeconfig=/root/.kube/config --context=external -n hex-dev get pvc hex-postgres-pvc
```

- **Local development** uses [`apps/back-end/support/.env.example`](../apps/back-end/support/.env.example) and [`apps/front-end/support/.env.example`](../apps/front-end/support/.env.example) as templates for each app's private `.env`. Use a local or standalone database URL. The cluster Service hostname is for use inside Kubernetes. See the [local PostgreSQL setup](../README.md#start-with-local-postgresql).
- **Schema maintenance** uses `pnpm db:apply` with the verified target database and, when available, a direct `MIGRATION_DATABASE_URL` for the schema owner. Review [`docs/sql/`](sql/) and [`scripts/database.ts`](../scripts/database.ts) before deployment. Apply required migrations before restarting the application. Reserve `pnpm db:iam` for initial standalone setup. Confirm the database target and authorization before running seed, knowledge import or staff provisioning commands, which write data.
- **Backups** should cover the support database and any separate IAM database before schema changes. Record the backup timestamp and confirm a recovery path that includes required PostgreSQL roles and any separately stored attachments. Restore drills belong on an isolated database. The bound PVC identifies live storage and its location.
- **Jobs and email** run in the API pods. For a delivery incident, check API logs and the staff notification queue. Confirm `BACKGROUND_JOBS_ENABLED` and the environment-specific email settings before retrying failed deliveries. Review [website and SMTP configuration](website-integration.md) for provider-specific settings.

## Troubleshooting

| Symptom | What to check |
| --- | --- |
| `current-context is not set` or `localhost:8080` | Unset the stale `KUBECONFIG` or explicitly pass the readable kubeconfig for the intended cluster. |
| GitLab builds pass and a restart job fails | Open the failing `restart-api-*` or `restart-web-*` job. A runner image pull error is a CI runner problem. `KUBECONFIG_SOURCE empty` points to the CI variable or its scope. `Forbidden` points to the deploy identity's permissions. `NotFound` requires verifying the target namespace and whether the deployments exist. |
| `ImagePullBackOff` | Check pod events, the configured image reference and the namespace's `image-secret` reference without printing its values. |
| Successful rollout with old behavior | Compare both containers' running image IDs against the intended build digests and inspect the image pull policies. |
| Web works but API readiness fails | Check API logs, PostgreSQL service endpoints in `hex-dev` for dev, and the expected support schema. |
| API is ready but the site is unavailable | Check the ingress host, TLS, class and web service endpoints, then test from the affected network. |

Examples for collecting dev diagnostics:

```bash
kubectl --kubeconfig=/root/.kube/config --context=external -n hex-support-dev \
  get events --sort-by=.lastTimestamp
kubectl --kubeconfig=/root/.kube/config --context=external -n hex-support-dev \
  logs -l app=hex-support -c api --tail=100 --prefix=true
kubectl --kubeconfig=/root/.kube/config --context=external -n hex-support-dev \
  logs -l app=hex-support-web -c web --tail=100 --prefix=true
```

For a release or incident, record the environment, context, namespace, Git commit or pipeline, previous and current image digests, migration or backup reference, and the checks that passed. Keep secret values and customer data out of the record.
