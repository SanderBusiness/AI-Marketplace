# Preview deployments for a prebuilt image

Showing a branch online before it is merged: use Coolify's own **Preview Deployments** on
the existing application. Don't create a second "demo" application for it. This also works
for `build_pack: dockerimage` applications (checked on Coolify 4.7.13): each preview has
its own image tag, and the production container and its tag aren't touched.

## One-time setup

1. Enable previews on the application and set the **Preview URL template**. The default is
   `{{pr_id}}.{{domain}}`. Use a fixed name such as `demo.{{domain}}` when another system
   has to know the address (CORS, OAuth); then show one pull request at a time.
2. DNS: the preview host must point at the server. Check for a wildcard record first.
3. Backend CORS: add the preview origin to the API's allowed origins and restart the API
   (see below). Verify with a preflight for the old origins, the new one and a foreign one.
4. Send `X-Robots-Tag: noindex, nofollow` on the preview host.
5. A frontend preview usually talks to the production API. Tell the user that saving
   something there changes real data. Leave analytics keys out of the preview build.

## Workflow

Separate from the production workflow, on `pull_request` (`labeled`, `synchronize`,
`reopened`), limited to a label such as `demo`. Build and push `<image>:pr-<number>`, never
`latest`, then:

```
POST /api/v1/deploy?uuid=<application-uuid>&force=false&pull_request_id=<number>
```

**The preview must be opened once per pull request.** With a deploy-only API token the call
answers `Pull request N not found for this resource` *with HTTP 200*, so the workflow is
green while nothing is online. Opening a preview or changing its tag (`docker_tag=`) needs
the `write` permission. Open it in the UI (Preview Deployments, number + tag `pr-<number>`);
later pushes then redeploy it, because the tag stays the same. Don't widen the CI token
just for this.

## Worth knowing

- A preview has no rolling update: it is briefly down on each deploy.
- Right after the first deploy, HTTPS fails until Let's Encrypt has issued the certificate.
  Wait a minute and retry before looking for a fault.
- Each preview is an extra running container: check `free -m` first on a small server, and
  remove the preview when the pull request is done.

## Changing an env var on a git-built application without a rebuild

A normal deploy takes the newest commit and builds on the server. A **restart** keeps the
running commit and reuses its image, still with a rolling update, but only when the change
isn't a build setting. A variable marked "available at build time" does trigger a build:
turn that off for runtime-only variables first. The deployment log should say
`Build step skipped`.
