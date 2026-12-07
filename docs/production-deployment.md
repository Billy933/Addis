# Production deployment and seeding

These steps assume the existing production namespace is `hex-support`, the API deployment/container are `hex-support`/`api`, and the frontend deployment is `hex-support-web`. Substitute the actual production namespace if `SUPPORT_NS_PROD` has been overridden. Run `kubectl` from a machine already configured for the production cluster. Retain a recoverable database backup before publishing additional content, and leave the existing database and authentication secret values intact.

## Resolve a missing deployment before rollout

If `restart-api-prod` or `restart-web-prod` reports `deployments.apps ... not found`, the job reached a Kubernetes API but the named deployment was absent from the selected namespace. A restart cannot install a missing deployment. Check the cluster, namespace and resource names using the same kubeconfig stored in GitLab's `PROD_KUBECONFIG`:

```bash
kubectl config current-context
kubectl get deployments -A -o wide
```

If the deployment identity cannot list all namespaces, ask the cluster administrator to run the discovery command. Share the deployment listing rather than kubeconfig contents or Secret values. A developer machine's default kubeconfig may point at a different cluster.

Local maintenance notes record apps in `hex-support-dev` and an empty `hex-support` namespace on the inspected cluster. They do not establish which cluster GitLab's `PROD_KUBECONFIG` currently selects. Confirm the intended live installation before changing any pipeline targets.

Set project CI/CD variables to the confirmed existing target:

| Variable | Value |
| --- | --- |
| `PROD_KUBECONFIG` | Kubeconfig for the cluster containing the intended live installation |
| `SUPPORT_NS_PROD` | Its existing namespace; default `hex-support` |
| `SUPPORT_API_DEPLOYMENT_PROD` | Existing API deployment name; default `hex-support` |
| `SUPPORT_WEB_DEPLOYMENT_PROD` | Existing frontend deployment name; default `hex-support-web` |

The corresponding dev overrides are `SUPPORT_NS_DEV`, `SUPPORT_API_DEPLOYMENT_DEV` and `SUPPORT_WEB_DEPLOYMENT_DEV`, using `QA_KUBECONFIG`. A namespace or deployment-name override does not change image references: `main` builds `:prod` images, while `docker-deploy` builds `:dev` images. Verify that the selected deployments reference the images built by that branch before restarting. Do not point `main` at the dev installation merely to make the error disappear.

Push any CI changes and start a new pipeline after correcting the variables. Retrying a job from commit `fbe7403` still uses that commit's pipeline configuration, including its fixed deployment names. The updated job prints its target and lists visible deployments in the selected namespace when its target cannot be read; it stops before restarting anything in that case. If the intended cluster has no installation at all, complete a separate initial deployment using the intended existing database and production configuration. Do not initialize or seed a different database to address a missing Kubernetes deployment.

## Deploy and seed the existing installation

1. Confirm the cluster and existing application images without printing secret values:

   ```bash
   kubectl config current-context
   kubectl -n hex-support get deployment hex-support hex-support-web \
     -o 'custom-columns=NAME:.metadata.name,IMAGE:.spec.template.spec.containers[*].image,PULL:.spec.template.spec.containers[*].imagePullPolicy'
   ```

   The pipeline publishes `hex-support-api:prod` and `hex-support-web:prod` under `$TELE_REGISTRY/erprelatedproduct/`. The running deployments must reference those images. Because these tags are reused, their containers need `imagePullPolicy: Always` to fetch the current image when restarted. A rollout restart does not change an image reference. If only the pull policy needs correction, use these targeted patches; they trigger rollouts and retain the existing secrets and database configuration:

   ```bash
   kubectl -n hex-support patch deployment hex-support --type=strategic \
     -p '{"spec":{"template":{"spec":{"containers":[{"name":"api","imagePullPolicy":"Always"}]}}}}'
   kubectl -n hex-support patch deployment hex-support-web --type=strategic \
     -p '{"spec":{"template":{"spec":{"containers":[{"name":"web","imagePullPolicy":"Always"}]}}}}'
   ```

2. Push the application release to `main` if it has not already been pushed. In GitLab, open **Build > Pipelines > New pipeline** (called **Run pipeline** on older versions), select `main`, and add `FORCE_BUILD_ALL=true`. Keep the existing registry and `PROD_KUBECONFIG` CI secrets. Wait for `validate`, both `build-*-prod` jobs and both `restart-*-prod` jobs to succeed. Resolve any runner image-pull failure before continuing; see [CI image-pull troubleshooting](website-integration.md#ci-deployment-image-pull-failures).

3. Wait for both existing deployments to become ready:

   ```bash
   kubectl -n hex-support rollout status deployment/hex-support --timeout=180s
   kubectl -n hex-support rollout status deployment/hex-support-web --timeout=180s
   ```

4. Validate the bundled knowledge catalog inside the updated API container. This performs no database writes:

   ```bash
   kubectl -n hex-support exec deployment/hex-support -c api -- \
     env TSX_DISABLE_CACHE=1 node --import tsx /app/scripts/import-hex-knowledge.ts
   ```

5. To add the bundled published knowledge articles and FAQs to the existing production database, run:

   ```bash
   kubectl -n hex-support exec deployment/hex-support -c api -- \
     env TSX_DISABLE_CACHE=1 node --import tsx /app/scripts/import-hex-knowledge.ts --publish
   ```

   The catalog contains 66 articles, including 14 FAQs. The command inherits the API container's production `DATABASE_URL`; do not copy a development `.env` into the container. It inserts missing articles, revisions and audit records in one transaction and reports `inserted` and `preserved` counts. Existing `(slug, locale)` records, including draft content and FAQ classification, are skipped. A rerun does not overwrite staff edits. To classify an existing article as an FAQ, select **Display this article as an FAQ** in `/internal/knowledge` and publish it.

6. Optionally add the six starter draft guides as well:

   ```bash
   kubectl -n hex-support exec deployment/hex-support -c api -- \
     env TSX_DISABLE_CACHE=1 node --import tsx /app/scripts/seed.ts
   ```

   This separate seed preserves matching existing articles and does not publish the new drafts or create staff accounts. The published-content import in step 5 is sufficient to add the bundled public FAQ content.

7. Check `/knowledge?view=faq`, `/help`, `/sitemap.xml` and existing records in `/internal/tickets` using the deployed public domain. Use an existing staff login. No application restart is needed after importing content. If Ask Hex is enabled, it can retrieve the published articles through its existing backend configuration.

These commands do not call `db:iam`, `db:local`, `db:provision` or reset the database. An already provisioned installation needs no schema migration for this website release. If production predates the FAQ schema, review its migration status and apply the missing existing migrations before importing; do not reinitialize IAM.

References: [manual GitLab pipelines](https://docs.gitlab.com/ci/pipelines/#run-a-pipeline-manually), [CI variable precedence](https://docs.gitlab.com/ci/variables/#ci-cd-variable-precedence), [restarting existing workloads](https://kubernetes.io/docs/reference/kubectl/generated/kubectl_rollout/kubectl_rollout_restart/), [executing commands in deployment containers](https://kubernetes.io/docs/reference/kubectl/generated/kubectl_exec/), and [Kubernetes image pull policies](https://kubernetes.io/docs/concepts/containers/images/#image-pull-policy).
