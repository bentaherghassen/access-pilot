# Crawler Security

## Policy
Only analyze websites that the customer owns or is authorized to test. The product must communicate this requirement and provide an abuse-reporting process.

## Required defenses
- Validate URL scheme and hostname.
- Resolve DNS and reject prohibited address ranges.
- Revalidate every redirect and every navigation target.
- Enforce egress restrictions at the worker/container/network layer.
- Block loopback, private, link-local, multicast, reserved, and metadata destinations.
- Defend against DNS rebinding and alternate IP encodings.
- Restrict ports, protocols, page count, depth, concurrency, response size, bandwidth, CPU, memory, and wall-clock time.
- Disable unnecessary browser capabilities and isolate filesystem/process access.
- Do not mount secrets or production credentials into browser workers.
- Sanitize and minimize captured HTML, screenshots, and logs.
- Apply retention limits to artifacts.

## Operational controls
Use separate worker pools, quotas, kill switches, monitoring, and incident procedures. Test defenses using controlled fixtures, not by probing unrelated real systems.
