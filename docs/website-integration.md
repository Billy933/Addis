# Addissystems website and support

The public e-invoice website and help center share the existing React/TanStack frontend and Hono backend. The frontend serves every page and proxies `/api` to Hono under one public origin. The original e-invoice Express server is no longer needed for this deployment.

| URL | Purpose |
| --- | --- |
| `/` | Addissystems product website, plans and published FAQs |
| `/#product` | Product tour using the original product images |
| `/#solutions` | Invoicing, analytics, integrations and administration |
| `/#plans` | Starter, Business, Professional and Enterprise enquiries |
| `/contact?intent=demo` | Request a sales demonstration |
| `/contact?plan=BUSINESS` | Sales enquiry with the selected plan |
| `/help` | Existing support overview and article search |
| `/knowledge?view=faq` | Published FAQ answers |
| `/tickets/new` | Account-free company support request with ticket reference |
| `/internal/sign-in` | Staff login, accessed directly |
| `/internal` | Authenticated support workspace with its own navigation |
| `/internal/account` | Staff account security |

The public header, mobile navigation and footer contain no staff sign-in or workspace links. Staff pages use a separate layout and session provider under `/internal`; public pages do not fetch the staff session or open its event stream. Authentication and role checks still protect the staff workspace and API. This separation uses the same frontend and backend, with no extra deployment or database migration.

Saved `/sign-in`, `/account`, `/agent` and `/agent/*` links redirect to their `/internal` equivalents, preserving query parameters and fragments. Private API endpoints remain at `/api/agent/*` for compatibility. Open `/internal/sign-in` directly to manage tickets, FAQs and announcements.

## Content and design

The logo, screenshots, company contacts, product scope and plan capabilities come from `/home/chala/Desktop/work/addissystems/addissystems-e-invoice`. The source project is preserved (source commit `40a4ee3dc84b689e9db4c18c9e2d8b295ec18505`). Public branding is Addissystems; existing Hex support records, FAQ content, authentication and API names remain compatible.

The design uses the source website's navy and blue palette, locally served Manrope, Mesob controls, a shared responsive header/footer and real product screenshots. Taste's centered product composition and pinned product tour are combined with UI UX Pro Max's accessible navigation, form feedback, reduced-motion and responsive guidelines. The original brand colors and contact details take precedence over generated skill suggestions. Plans have tailored quotes; no prices, customer testimonials or accreditation claims were invented.

Product images are bundled locally. The two PNG compositions are delivered as approximately 137 KB of WebP instead of approximately 3 MB of PNG. The Taste tour restores a static layout on smaller screens, under reduced motion and when its module is unavailable. Vendor JavaScript is retained unmodified under `apps/front-end/support/src/vendor/taste` and bundled through the typed product-tour adapter. Its stylesheet remains under `public/design/moments`, referenced from HTML. Application source never imports JavaScript from `public`.

## Sales email

The existing e-invoice `/api/contact` endpoint now runs in Hono. It validates the shared contact contract, checks origin/content type, limits request sizes, rejects the honeypot and applies a database-backed IP rate limit. SMTP mail uses the selected sales or support mailbox and sets the visitor as Reply-To. A success response is returned only after SMTP accepts the message. A missing or failed SMTP configuration displays the direct email/phone alternative and retains the visitor's form.

Configure the backend environment using the same values as the source site's deployment:

```dotenv
SMTP_HOST=
SMTP_PORT=465
SMTP_SECURE=true
SALES_SMTP_USER=
SALES_SMTP_PASS=
SALES_MAIL_FROM=sales@addissystems.et
SALES_EMAIL=sales@addissystems.et
SUPPORT_SMTP_USER=
SUPPORT_SMTP_PASS=
SUPPORT_MAIL_FROM=support@addissystems.et
SUPPORT_EMAIL=support@addissystems.et
```

Support requests from the website use the existing durable ticket workflow and notification outbox. Sales enquiries use the contact SMTP endpoint. Existing ticket notifications continue to use their existing Resend configuration.

## Run and deploy

From `hex-support`, use `pnpm dev` locally. For production, run `pnpm install --frozen-lockfile`, `pnpm build` and `pnpm start`, or deploy the existing API/frontend containers behind the same origin. Configure `APP_URL` as that public HTTPS origin and `API_PROXY_TARGET` as the private Hono origin. The merge introduces no database tables or migrations. Existing deployments must still include the already-required support schema migrations. Existing private environment values and data are retained.

Keep the standalone e-invoice deployment until the combined site's domain and runtime configuration are switched and verified. This source integration does not change DNS, deploy containers or send real email during testing.

Set the frontend's `SITE_URL` to the final public origin for canonical links and the published-content sitemap. Public HTML is rendered by `server.mjs` using the bundled React server entry. Deploy both the client files and `dist/server` through the existing frontend container. See [SEO setup](seo.md) for preview controls, crawler behavior and Search Console checks.

## Reuse the existing production installation

The production installation remains the source of truth for FAQs, knowledge articles, staff accounts and tickets. Keep its existing database and `hex-support-env` secret. In particular, preserve `DATABASE_URL`, `AUTH_DATABASE_URL` when configured, `AUTH_SECRET`, the authentication tenant settings, and the existing email and attachment-storage settings. The frontend continues to proxy `/api` to the same Hono service through `API_PROXY_TARGET`; it does not connect to PostgreSQL directly.

For the website-integration release, the support SQL files and migration runner are unchanged. An already provisioned production installation does not need a new database, data import, seed, administrator provisioning or schema migration for this release. The API container and CI rollout scripts do not run those setup commands on startup. Existing knowledge revisions, published FAQs, ticket history and staff memberships remain in the same database.

The existing site at `hex-support-dev.hexerp.et` is the confirmed release target. Both release branches use a project-specific `SUPPORT_KUBECONFIG` File variable for the cluster containing those apps. `main` uses `SUPPORT_NS_PROD`, default `hex-support-dev`, and publishes `:prod` images. The `restart-*-prod` job names do not require a separate production namespace. Shared Hex `QA_KUBECONFIG` and `PROD_KUBECONFIG` values are not used by Support's restart jobs.

In GitLab **Settings > CI/CD > Variables**, remove an old `SUPPORT_NS_PROD=hex-support` override or change it to `hex-support-dev`; project variables override YAML defaults. Set `SUPPORT_KUBECONFIG` to a limited deployment-restarter kubeconfig for the actual Support cluster. The deployment names default to `hex-support` and `hex-support-web`. Do not upload an administrator kubeconfig as the CI credential. Start a new `main` pipeline with `FORCE_BUILD_ALL=true` after the admin setup below and after pushing the updated CI configuration.

Support now follows Hex's deployment boundary: a cluster administrator configures deployment images, `Always` pull policies and RBAC, then CI checks the named deployment's image and pull policy and runs `kubectl rollout restart` and `kubectl rollout status`. A mismatched image or pull policy stops the job before restarting, so a `main` release cannot silently restart an existing `:dev` image or reuse a cached tag. CI prints the selected context, API server and target namespace, without printing kubeconfig credentials. It performs no broad namespace deployment listing and does not apply manifests, set image references, create application/database resources, run SQL, seed content or provision accounts. Rollouts for the same namespace and deployment are serialized across pipelines.

The `docker-deploy` branch also targets this existing installation with `SUPPORT_KUBECONFIG` and `:dev` images. Use `main` for the current release. Since both branches can restart the same site, the administrator must keep the deployments' image tags aligned with the branch used for releases. Do not apply all of `deploy/k8s/` unchanged to update the existing site: those bootstrap manifests contain development image tags and default frontend settings.

Updating both application images retains the database and also provides the new `/api/contact` and `/api/public/sitemap` endpoints required by the merged website. Leaving the backend image unchanged retains its existing FAQ and ticket APIs, but does not add those new endpoints. Sales email additionally needs the SMTP settings described above. Keep the current public domain and backend `APP_URL`; if the domain changes, update `APP_URL` and frontend `SITE_URL` together.

After rollout, check the existing published answers at `/knowledge?view=faq`, sign in with an existing staff account at `/internal/sign-in`, and open an existing ticket at `/internal/tickets`. These checks should use existing records rather than recreating them. Live database preservation and application compatibility still need verification on the production installation; a source review cannot confirm the running cluster's configuration.

See [Hex client knowledge](knowledge/README.md) for the content validation and publishing commands and their handling of existing articles.

### Cluster admin setup for Hex-style restarts

The CI error `system:serviceaccount:default:deployment-restarter-sa ... cannot list ... hex-support-dev` shows that the supplied identity lacks that access. A `NotFound` response also requires checking the selected cluster and the deployment's existence. Matching Hex's CI commands does not repair a wrong kubeconfig or grant permissions. Run the following from the repository root on a machine with administrator access to the cluster containing the existing Support site.

1. Select the actual administrator kubeconfig and context. The wrapper rejects an empty or unreadable path instead of falling back to a different cluster:

   ```bash
   read -r -p 'Absolute path to the Support cluster admin kubeconfig: ' support_admin_kubeconfig
   read -r -p 'Support cluster context: ' support_admin_context
   support_admin() {
     if [[ "$support_admin_kubeconfig" != /* || ! -r "$support_admin_kubeconfig" || -z "$support_admin_context" ]]; then
       printf '%s\n' 'A readable absolute kubeconfig path and context are required.' >&2
       return 1
     fi
     kubectl --kubeconfig="$support_admin_kubeconfig" --context="$support_admin_context" "$@"
   }
   support_admin config view --minify -o jsonpath='{.clusters[0].cluster.server}'
   support_admin -n hex-support-dev get deployment hex-support hex-support-web \
     -o 'custom-columns=NAME:.metadata.name,IMAGE:.spec.template.spec.containers[*].image,PULL:.spec.template.spec.containers[*].imagePullPolicy'
   support_admin -n default get serviceaccount deployment-restarter-sa
   ```

   Continue only when both existing deployments and the intended service account are present on this cluster. If the account is absent, the cluster administrator must issue a limited restarter identity and its kubeconfig here; copying a token from another cluster will not work.

2. Apply the scoped Role and RoleBinding for that existing account:

   ```bash
   support_admin apply -f deploy/k8s/ci/rollout-rbac.yaml
   support_admin auth can-i get deployment/hex-support -n hex-support-dev \
     --as=system:serviceaccount:default:deployment-restarter-sa
   support_admin auth can-i patch deployment/hex-support -n hex-support-dev \
     --as=system:serviceaccount:default:deployment-restarter-sa
   support_admin auth can-i patch deployment/hex-support-web -n hex-support-dev \
     --as=system:serviceaccount:default:deployment-restarter-sa
   ```

   The Role permits `get`, `list`, `watch` and `patch` for only the two named deployments in `hex-support-dev`. Named list/watch requests must use a matching `metadata.name` field selector, as `rollout status` does. It grants no direct Secret, pod-exec, database or storage permissions. Kubernetes RBAC restricts deployment objects and verbs, not individual patch fields; the CI script performs only restarts. Existing grants to the same account are additive; this manifest does not revoke permissions managed by Hex or another project. If using a differently named restarter identity, adjust the binding's subject before applying it.

3. After `build-api-prod` and `build-web-prod` have published the intended images, prepare the existing deployments for `main` releases:

   ```bash
   support_admin -n hex-support-dev patch deployment hex-support --type=strategic \
     --patch-file deploy/k8s/ci/api-main-image.patch.yaml
   support_admin -n hex-support-dev patch deployment hex-support-web --type=strategic \
     --patch-file deploy/k8s/ci/web-main-image.patch.yaml
   support_admin -n hex-support-dev rollout status deployment/hex-support --timeout=180s
   support_admin -n hex-support-dev rollout status deployment/hex-support-web --timeout=180s
   ```

   These image patches use the existing SWR registry and change only the named container's image and pull policy; they trigger rollouts. They retain the existing environment, `hex-support-env`, database connection, mounts, ports and probes. Adjust the image paths in the patches first if the project's `TELE_REGISTRY` or image variables point to a different registry. Apply these files with `kubectl patch --patch-file`, not `kubectl apply`.

4. Obtain the limited restarter kubeconfig issued on this same cluster, and save it as the project's **File** CI/CD variable `SUPPORT_KUBECONFIG`. Keep the file contents private. Its account should match the RoleBinding above. Set the branch protection and variable availability consistently so the intended release branch can read it. Remove or correct any old `SUPPORT_NS_PROD=hex-support` override.

5. Start a new pipeline on `main` with `FORCE_BUILD_ALL=true`. Check that the trace's API server matches the Support cluster, the namespace is `hex-support-dev`, and both rollouts succeed. `NotFound` requires correcting the target/existing deployment; `Forbidden` requires the administrator to correct RBAC. No seed or database reset is part of this repair.

References: [Kubernetes named-resource RBAC](https://kubernetes.io/docs/reference/access-authn-authz/rbac/#referring-to-resources), [authorization checks](https://kubernetes.io/docs/reference/kubectl/generated/kubectl_auth/kubectl_auth_can-i/), and [GitLab File variables](https://docs.gitlab.com/ci/variables/#use-file-type-cicd-variables).

## CI deployment-image pull failures

The rollout jobs use `KUBECTL_IMAGE`, defaulting to the pinned public image `alpine/k8s:1.28.15`. They try `always` first and then `if-not-present`, so a registry outage can fall back to an existing local image. This affects the rollout jobs only. The fallback does not repair the runner host's network and cannot supply an image that has never been pulled.

If preparation fails with `dial tcp [IPv6-address]:443: connect: network is unreachable`, the Docker daemon could not reach the selected Docker Hub address before the job script started. Check on the Docker host used by the failing runner, rather than on a developer laptop:

```bash
docker image inspect alpine/k8s:1.28.15 --format '{{.Id}}'
curl -4 --connect-timeout 10 -I https://registry-1.docker.io/v2/
curl -6 --connect-timeout 10 -I https://registry-1.docker.io/v2/
```

An HTTP 401 from this unauthenticated registry endpoint confirms connectivity; a connection error does not. If the image is missing, repair the daemon host's network/DNS/IPv6 route or its required daemon proxy, then pull the image successfully. A curl result from the host alone does not prove that Docker's own proxy and registry connections work.

The runner administrator must permit both policies in the existing runner's `[runners.docker]` block in `/etc/gitlab-runner/config.toml` for the fallback to be available:

```toml
[runners.docker]
  allowed_pull_policies = ["always", "if-not-present"]
```

Merge that setting into the existing runner block; keep its other settings. If the allowed-policy list is omitted, it defaults to the runner's configured pull policies, normally `always`. A project cannot override the administrator's restrictions.

For persistent Docker Hub access problems, mirror the same shell-capable kubectl image to a registry the runner can reach, verify that image exists, and set the project's `KUBECTL_IMAGE` CI/CD variable to its full image reference. Private job-image authentication must already be available to GitLab Runner through `DOCKER_AUTH_CONFIG` or its supported Docker credential configuration. Logging in from `before_script` is too late for pulling the job's own image. Keep authentication values in CI secrets and never in this repository.

Run a new pipeline after pushing CI configuration changes. Local YAML validation does not establish that the remote runner can pull the image or complete a Kubernetes rollout.

References: [GitLab pull-policy fallback and allowed policies](https://docs.gitlab.com/runner/executors/docker/#set-multiple-pull-policies), [private job-image authentication](https://docs.gitlab.com/ci/docker/using_docker_images/#access-an-image-from-a-private-container-registry), and [Docker daemon proxy configuration](https://docs.docker.com/engine/daemon/proxy/).
