# Retire the EC2 and CloudFront deployment

Decision (2026-11-30): the Lambda service `gaapminder-web` in account
859609798136 is the product. The EC2 and CloudFront deployment in account
955541681684 is retired.

## Inventory to retire (from `aws-release-state.json`, dated 2026-09-30)

| Resource | Identifier | Action |
| --- | --- | --- |
| CloudFront distribution | `EOSYA88122OTD`, `d3255vdlbmx7x.cloudfront.net` | Disable, wait for Deployed, delete |
| EC2 instance (current) | `i-0a7dd9079ee94fef1` | Stop, snapshot data volume, terminate |
| EC2 instance (previous) | `i-0dcd29f3f2bcae45c` | Verify state; terminate if still present |
| Elastic IP | `eipalloc-03f682dfdbff5655a` (52.73.193.130) | Disassociate and release after termination |
| Security group | `sg-0cd9d0cfb7c75198c` | Delete after instances are gone |
| IAM role and instance profile | `gapminder-release-ed49755c` | Delete after instances are gone |
| SSM health guard | `financial-health-guard.timer` on the instance | Dies with the instance; remove any SSM association |
| Release bucket | `gapminder-release-ed49755c-955541681684` | Keep. Holds release archives and receipts. Add a lifecycle rule to Glacier after 30 days |
| Private data bucket | `gapminder-wrds-private-955541681684-us-east-1` | Keep. Licensed source data; do not delete without checking the licence's retention terms |

Everything above is **unverified** until read in the account; the release
state is two months old and the previous instance may already be gone.

## Order of operations

1. **Read before touching.** Describe the instance, distribution, EIP and
   security group. Confirm the distribution has no alternate domain names
   (CNAMEs) and that no Route 53 record points at it. If a custom domain
   exists, redirect it to the Lambda URL first.
2. **Preserve the data.** Create an EBS snapshot of the volume mounted at
   `/mnt/gapminder-backfill` (holds `releases/20260930-wrds-history-pead-r2/database.sqlite3`)
   and tag it `retired-release=20260930-wrds-history-pead-r2`. Record the
   snapshot id in this file.
3. **Disable CloudFront.** Set `Enabled=false` on `EOSYA88122OTD` and wait for
   status Deployed (10 to 20 minutes). The public URL starts returning errors
   at this point.
4. **Stop, then terminate** `i-0a7dd9079ee94fef1`. Check
   `i-0dcd29f3f2bcae45c` and terminate it if it still exists.
5. **Release the Elastic IP** and delete the security group.
6. **Delete the CloudFront distribution** once Deployed in the disabled state.
7. **Delete the instance profile and role.**
8. **Buckets stay.** Apply the lifecycle rule to the release bucket. Leave the
   private data bucket untouched pending the licence review.
9. **Verify.** `aws ec2 describe-instances` shows both ids terminated or not
   found; `aws cloudfront get-distribution` returns NoSuchDistribution; the
   old URL no longer resolves to content.
10. **Record.** Write snapshot id, timestamps and command ids below.

## Status: blocked, needs the account holder

2026-11-30 03:10 UTC. The owner of this repository reports no access to
account 955541681684, so none of the steps above can be run from this
engagement. Two attempts to sign in landed in account 859609798136 instead.

Whether the old site is still serving could not be confirmed from the build
environment: the CloudFront host and the origin IP are not reachable through
its outbound proxy, so the result is **unverified** rather than "down".

What the account holder, or whoever can sign in to 955541681684, should do:

1. Run steps 1 to 10 above in that account, in order.
2. If the account is closed or was never theirs, the resources are already
   gone or belong to someone else; record that here and close this item.
3. Until then, treat `https://d3255vdlbmx7x.cloudfront.net` as a stale public
   copy of the September 2026 dataset that may still be reachable by anyone
   who has the link. Do not publish or share that address.

## Execution log

| Step | Time (UTC) | Evidence |
| --- | --- | --- |
| | | |
