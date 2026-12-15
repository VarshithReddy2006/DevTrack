import type { ConceptDefinition } from '../concepts.types.js';
import { getCsDiagramSvg } from '../csDiagrams.js';

const MODULE_ID = 'cs-mod-4';
const MODULE_TITLE = 'Module 4: Computer Networks';
const MODULE_ORDER = 4;

export const CS_MODULE_4: ConceptDefinition[] = [
  {
    id: 'cs-net-osi-tcpip',
    domain: 'cs-concepts',
    title: 'OSI & TCP/IP Encapsulation, Subnetting, CIDR & NAT',
    subtitle: 'L7-to-L2 headers, MAC vs IP routing, CIDR masks & private-to-public NAT',
    level: 'beginner',
    track: 'core-cs',
    subTrack: 'networks',
    isOptional: false,
    estimatedMinutes: 15,
    moduleId: MODULE_ID,
    moduleTitle: MODULE_TITLE,
    moduleOrder: MODULE_ORDER,
    subtopicOrder: 1,
    summary:
      'Every network payload wraps downward through L7 application data, L4 ports, L3 global IP routing headers, and L2 hop-by-hop MAC Ethernet frames—while CIDR subnet masks and stateful NAT gateways stretch IPv4 address spaces safely.',
    studyNotes: {
      coreDeepDive: [
        'Each OSI encapsulation step prepends a layer header (segment -> IP packet -> Ethernet frame + FCS trailer). L3 IP addresses identify ultimate logical endpoints end-to-end, whereas L2 MAC addresses rewrite at every intermediate router hop via ARP.',
        'CIDR (`192.168.10.0/24`) splits 32 bits cleanly into network prefix vs host bits (`2^(32 - N) - 2` usable hosts reserving network ID & broadcast ID), replacing wasteful rigid Class A/B/C boundaries.',
        'RFC 1918 private subnets (`10.0.0.0/8`, `172.16.0.0/12`, `192.168.0.0/16`) traverse outbound internet routers via PAT/SNAT tracking internal `(privIP:privPort <-> pubIP:ephPort)` tuples inside a stateful NAT connection table.',
      ],
      capacityAndScale: [
        'Keep payloads fitting inside standard 1500-byte Ethernet MTU (leaving `1460B` MSS after 20B IP + 20B TCP headers) so intermediate WAN routers avoid slow packet fragmentation or PMTUD ICMP drops.',
        'Large-scale CGNAT gateways limit concurrent ephemeral ports (`~64k` per public IP) cleanly using source+dest 5-tuple sharing.',
      ],
      failureModes: [
        'Misconfigured MTU over VPN/VXLAN overlay tunnels (`1500B` + tunnel overhead) drops blackholed large TCP packets silently when strict firewalls drop ICMP `Fragmentation Needed`.',
        'NAT table exhaustion (`conntrack_max`) under high short-lived microservice HTTP traffic drops new outbound SYNs until socket reuse (`SO_REUSEADDR` / connection pooling) relieves pressure.',
      ],
    },
    diagramSvg: getCsDiagramSvg('cs-net-osi-tcpip'),
    architectureFlow: [
      'Application writes HTTP/JSON stream at L7; L4 TCP/UDP prepends source and destination 16-bit port numbers.',
      'L3 IP checks CIDR routing table (`longest prefix match`), wraps source/dest IP, decrements TTL per hop.',
      'Sender queries ARP broadcast on LAN to resolve next-hop Gateway MAC and frames payload into L2 Ethernet frame (<=1500B MTU).',
      'Edge NAT gateway swaps internal private IP:port to public IP:ephemeralPort and forwards packet toward internet backbone.',
    ],
    tradeOffs: [
      {
        topic: 'Subnet Sizing (`/24` vs `/28` in VPCs)',
        whenToUse: '`/24` (254 hosts) avoids premature IP exhaustion in autoscale Kubernetes node/pod CIDR pools.',
        whenToAvoid: 'Tiny point-to-point transit links wasting 250 public/routable IPs.',
        alternative: 'IPv6 `/64` native subnets eliminating NAT completely',
      },
      {
        topic: 'SNAT / NAT Gateway vs IPv6 Egress-Only Gateway',
        whenToUse: 'Private subnets talking to external IPv4 SaaS APIs safely without inbound exposure.',
        whenToAvoid: 'High-volume AWS S3/DynamoDB traffic paying per-GB NAT Gateway processing tolls.',
        alternative: 'Private VPC Gateway Endpoints routing inside datacenter backbone at zero NAT cost',
      },
    ],
    scaleBenchmarks: [
      { label: 'Ethernet MTU / TCP MSS', value: '1500 B / 1460 B', note: 'Deduction of 20B IP + 20B TCP base headers' },
      { label: '/26 Subnet Capacity', value: '62 usable hosts', note: '2^(32-26) - 2 = 64 - 2 addresses' },
    ],
    youtubeLinks: [
      {
        title: 'The OSI Reference Model (Part 1)',
        channel: 'Neso Academy',
        url: 'https://www.youtube.com/watch?v=qBXmbJZQ5rY',
        focus: 'Layer-by-layer PDUs, headers & responsibility boundaries cleanly explained',
      },
      {
        title: 'Lower layers of the OSI model (Networking ep 7)',
        channel: 'Ben Eater',
        url: 'https://www.youtube.com/watch?v=MGAaTqFct_I',
        focus: 'Inspecting real physical Ethernet signals, MAC headers & frame captures',
      },
      {
        title: 'The Internet Protocol (Networking ep 8)',
        channel: 'Ben Eater',
        url: 'https://www.youtube.com/watch?v=rPoalUa4m8E',
        focus: 'IPv4 header fields, TTL decrementing, subnets & multi-hop routing mechanics',
      },
    ],
    rapidQA: [
      {
        id: 'cs-net-osi-q1',
        question: 'Why does a packet carry BOTH a MAC address (L2) and an IP address (L3)?',
        answer:
          'IP addresses remain constant end-to-end from source client to destination server for global multi-hop routing; MAC addresses rewrite at every router hop purely to hand the Ethernet frame across the local physical link.',
      },
      {
        id: 'cs-net-osi-q2',
        question: 'How many usable host IPs exist inside `10.20.4.0/26` and what is its broadcast address?',
        answer:
          'Subnet mask has `32 - 26 = 6` host bits (`2^6 = 64` total addresses, `62` usable). Range is `10.20.4.0` (network) through `10.20.4.63` (broadcast), usable `.1` to `.62`.',
      },
      {
        id: 'cs-net-osi-q3',
        question: 'At which OSI layer does NAT operate and why does standard NAT break peer-to-peer inbound connections?',
        answer:
          'NAT operates across L3/L4 rewriting IP addresses and TCP/UDP ports (`PAT`). Outbound packets create temporary mapping entries; unsolicited inbound peers cannot guess dynamic port mappings behind firewall NAT without STUN/TURN/hole-punching.',
      },
      {
        id: 'cs-net-osi-q4',
        question: 'What is ARP and why can ARP spoofing happen on untrusted local Wi-Fi networks?',
        answer:
          'ARP maps an on-link IPv4 address to its hardware MAC via unauthenticated LAN broadcast requests; any rogue host sending unsolicited forged ARP replies poisons victim ARP caches (mitigated by Dynamic ARP Inspection + HTTPS/TLS).',
      },
      {
        id: 'cs-net-osi-q5',
        question: 'What does `traceroute` actually exploit inside the IP header to discover every intermediate router?',
        answer:
          'It sends packets starting with `IP TTL = 1, 2, 3...`: each router decrementing TTL to 0 drops the packet and replies `ICMP Time Exceeded` with its own source IP.',
      },
    ],
    practicePrompt: 'Split `192.168.1.0/24` into 4 equal isolated subnets and trace every header swap from Laptop -> Home NAT Router -> Web Server.',
  },
  {
    id: 'cs-net-tcp-handshake',
    domain: 'cs-concepts',
    title: 'TCP 3-Way Handshake, TIME_WAIT, Flow & Congestion Control',
    subtitle: 'SYN/SYN-ACK/ACK, rwnd sliding windows, TIME_WAIT safety & CUBIC vs BBR pacing',
    level: 'intermediate',
    track: 'core-cs',
    subTrack: 'networks',
    isOptional: false,
    estimatedMinutes: 18,
    moduleId: MODULE_ID,
    moduleTitle: MODULE_TITLE,
    moduleOrder: MODULE_ORDER,
    subtopicOrder: 2,
    summary:
      'TCP guarantees reliable ordered delivery over lossy networks via randomized initial sequence numbers in the 3-way handshake, clean 2x MSL TIME_WAIT teardown, receiver-driven flow windows (`rwnd`), and sender-driven congestion pacing (`cwnd`).',
    studyNotes: {
      coreDeepDive: [
        '3-Way Handshake synchronizes initial sequence numbers (`ISN`) cleanly in both directions (`SYN(seq=x)` -> `SYN-ACK(seq=y, ack=x+1)` -> `ACK(ack=y+1)`), preventing old delayed packets from previous connections hijacking new sessions.',
        'Teardown (`FIN/ACK` both ways) leaves the active closer sitting in `TIME_WAIT` for `2x MSL` (~60-120s) to absorb late duplicate packets on the wire and ensure the remote side received our final `ACK`.',
        'In-flight unacknowledged bytes cap cleanly at `min(rwnd, cwnd)`: Flow Control (`rwnd` advertised by receiver prevents overwhelming a slow app socket buffer) vs Congestion Control (`cwnd` using Slow Start exponential ramp, Congestion Avoidance + AIMD/CUBIC, or RTT-min BBR pacing).',
      ],
      capacityAndScale: [
        'Default TCP Initial Congestion Window (`IW10` ~ 14.6 KB) caps how much HTML/CSS/TLS arrives in RTT #1—keep critical TLS certs and above-the-fold HTML compact!',
        'Nagle algorithm (`coalesce tiny packets`) paired carelessly with Delayed ACK freezes interactive RPC/UI frames by 40-200 ms unless `TCP_NODELAY` disables Nagle.',
      ],
      failureModes: [
        'SYN Flood DDoS saturates the server fixed-size half-open `SYN Queue` until `SYN Cookies` encode connection state directly inside server ISN without storing kernel memory.',
        'Clients making 5k short unpooled HTTP requests/s exhaust all `~28k` ephemeral ports into `TIME_WAIT` until HTTP keep-alive connection pooling eliminates repeat handshakes.',
      ],
    },
    diagramSvg: getCsDiagramSvg('cs-net-tcp-handshake'),
    architectureFlow: [
      'Client -> Server `SYN(ISN=x)`; kernel enqueues half-open state on SYN backlog queue (or replies stateless SYN cookie).',
      'Server -> Client `SYN-ACK(y, x+1)`; Client replies `ACK(y+1)` entering `ESTABLISHED` (data can ride on ACK #3).',
      'Steady state paces in-flight window to `min(rwnd, cwnd)` with Fast Retransmit upon 3 Duplicate ACKs.',
      'Active closer sends `FIN`, awaits final peer `FIN`+`ACK`, and holds `TIME_WAIT` for 2x MSL safely before freeing 4-tuple.',
    ],
    tradeOffs: [
      {
        topic: 'Loss-Based (CUBIC) vs Model-Based (BBR) Congestion Control',
        whenToUse: 'BBR maximizes throughput across noisy long-haul mobile/WAN links with packet loss by estimating bottleneck bandwidth/min-RTT instead of halving cwnd on every random 0.1% wireless drop.',
        whenToAvoid: 'Shallow unmanaged LAN switches sharing CUBIC/BBR where legacy tuning applies.',
        alternative: 'Linux default CUBIC',
      },
      {
        topic: 'Enable `TCP_NODELAY` vs Default Nagle Coalescing',
        whenToUse: 'Real-time JSON/gRPC APIs, DB drivers, Redis, WebSockets (eliminates 40ms-200ms Delayed-ACK stall).',
        whenToAvoid: 'Character-at-a-time raw Telnet keystroke streams over tiny modem links.',
        alternative: '`TCP_CORK` for deliberate multi-syscall header+body write batching',
      },
    ],
    scaleBenchmarks: [
      { label: 'TCP IW10 Burst Size', value: '10 segments (~14.6 KB)', note: 'Maximum payload transmitted in first round-trip post handshake' },
      { label: 'TIME_WAIT Window', value: '2x MSL (~60s Linux)', note: 'Connection pooling stops ephemeral port starvation under load' },
    ],
    youtubeLinks: [
      {
        title: 'TCP: Transmission Control Protocol (Networking ep 12)',
        channel: 'Ben Eater',
        url: 'https://www.youtube.com/watch?v=4IMc3CaMhyY',
        focus: 'Sequence numbers, sliding windows, ACKs & TCP header mechanics clearly explained',
      },
      {
        title: 'TCP connection walkthrough (Networking ep 13)',
        channel: 'Ben Eater',
        url: 'https://www.youtube.com/watch?v=F27PLin3TV0',
        focus: 'Real Wireshark packet capture trace of 3-way handshake, data ACKs & FIN teardown',
      },
      {
        title: 'Google Patches Linux Kernel with 40% TCP Performance (BBR/TCP)',
        channel: 'Hussein Nasser',
        url: 'https://www.youtube.com/watch?v=qo1FFNUVB-Q',
        focus: 'Production Linux TCP buffers, congestion tuning & kernel fast paths',
      },
    ],
    rapidQA: [
      {
        id: 'cs-net-tcp-q1',
        question: 'Why must TCP use a 3-Way Handshake instead of a 2-Way Handshake?',
        answer:
          'A 2-way handshake lets the server allocate buffers upon a stale delayed duplicate `SYN` without confirming the client actually wanted a fresh session or received the server `ISN`. The 3rd `ACK` confirms client liveliness and clock-free two-way sequence agreement.',
      },
      {
        id: 'cs-net-tcp-q2',
        question: 'Differentiate Flow Control vs Congestion Control precisely in TCP.',
        answer:
          'Flow Control (`rwnd` in TCP header) protects a slow receiver from buffer overflow (`EWOULDBLOCK` reader stalling). Congestion Control (`cwnd` tracked internally by sender) protects intermediate shared routers/links from packet collapse.',
      },
      {
        id: 'cs-net-tcp-q3',
        question: 'Why does the initiator closing a TCP socket sit in `TIME_WAIT` for 2x MSL instead of freeing the port instantly?',
        answer:
          '1) If the final `ACK` was dropped, the passive peer re-sends `FIN` so the active closer can ACK again cleanly. 2) Any lingering delayed packets from the dead socket expire off the network before the OS reuses that `(srcIP, srcPort, dstIP, dstPort)` 4-tuple.',
      },
      {
        id: 'cs-net-tcp-q4',
        question: 'Why do 3 Duplicate ACKs trigger Fast Retransmit instead of waiting for RTO timeout?',
        answer:
          'Three duplicate ACKs prove subsequent packets ARE reaching the receiver cleanly (network is still alive, just 1 segment missing), so retransmitting immediately avoids waiting 200ms-1s RTO and softens cwnd reduction.',
      },
      {
        id: 'cs-net-tcp-q5',
        question: 'What classic bug freezes small API writes by ~40ms when Nagle algorithm meets Delayed ACK?',
        answer:
          'Nagle buffers the second small write waiting for an ACK of the first chunk; meanwhile the receiver delays its ACK up to 40-200ms waiting for outbound reply data—causing a classic periodic deadlock stall until `TCP_NODELAY` is enabled.',
      },
    ],
    practicePrompt: 'Explain how SYN Flood attacks target the kernel SYN queue, and why stateless SYN Cookies neutralize it without dropping valid users.',
  },
  {
    id: 'cs-net-tcp-vs-udp',
    domain: 'cs-concepts',
    title: 'TCP vs UDP, Head-of-Line Blocking & QUIC Migration',
    subtitle: 'Stream ordering overhead vs datagram immediacy & mobile connection persistence',
    level: 'beginner',
    track: 'core-cs',
    subTrack: 'networks',
    isOptional: false,
    estimatedMinutes: 14,
    moduleId: MODULE_ID,
    moduleTitle: MODULE_TITLE,
    moduleOrder: MODULE_ORDER,
    subtopicOrder: 3,
    summary:
      'TCP models one strict ordered byte stream whose kernel reassembly stalls all independent messages behind a single lost packet (Head-of-Line blocking), whereas UDP/QUIC pushes framing and reliability selectively upward for zero-stall real-time streams and WiFi-to-5G migration.',
    studyNotes: {
      coreDeepDive: [
        'TCP guarantees reliability, strict FIFO byte ordering, and congestion pacing in kernel space (20-byte header), while UDP ships raw stateless datagrams cleanly with minimal 8-byte header (`SrcPort, DstPort, Length, Checksum`)—no handshake, no automatic retransmit.',
        'Transport Head-of-Line (HoL) Blocking: because kernel TCP exposes a single byte stream, losing Packet #1 freezes Packets #2-#10 sitting in the receive buffer even if they carry completely unrelated HTTP/2 images or JS streams!',
        'QUIC (RFC 9000, built over UDP) moves reliable independent streams, congestion control, and TLS 1.3 encryption into user space—isolating packet loss strictly to the affected stream and surviving IP transitions cleanly via a 64-bit `Connection ID`.',
      ],
      capacityAndScale: [
        'Real-time voice/video calls (WebRTC) and fast action games run over UDP/SRTP because waiting 300ms to retransmit stale audio creates robotic lag—dropping 1 bad frame silently beats freezing live conversation.',
        'Standard UDP lacks built-in congestion control if custom protocols ignore loss signals, risking self-inflicted network congestion collapse.',
      ],
      failureModes: [
        'TCP-over-TCP tunneling (e.g., old VPNs running TCP sessions inside an outer TCP tunnel) suffers catastrophic timeout backoff feedback loops known as "TCP Meltdown".',
        'Opening UDP DNS amplification vectors (spoofing victim source IP on tiny query yielding huge ANY response) must be blocked via BCP38 ingress filtering and response rate limiting.',
      ],
    },
    diagramSvg: getCsDiagramSvg('cs-net-tcp-vs-udp'),
    architectureFlow: [
      'TCP: Kernel enforces single FIFO stream sequence—drop of Pkt 1 stalls Pkts 2..N inside socket buffer (HoL blocking).',
      'UDP: Stateless 8-byte datagrams deliver independently at minimum jitter; app tolerates drops or builds custom reliability.',
      'QUIC (HTTP/3 over UDP): Assigns independent Stream IDs + Connection ID cleanly over UDP + TLS 1.3.',
      'Mobile handoff (WiFi -> 5G): Client IP changes cleanly without breaking QUIC session thanks to persistent Connection ID.',
    ],
    tradeOffs: [
      {
        topic: 'TCP Transport',
        whenToUse: 'Databases, SSH, payment RPCs, file downloads needing effortless kernel-managed reliability.',
        whenToAvoid: 'Live real-time voice/video streaming or mobile apps needing sub-RTT connection migration.',
        alternative: 'QUIC (for HTTP/3 reliable multiplexed) or UDP/WebRTC (drop-tolerant real-time)',
      },
      {
        topic: 'UDP Custom / WebRTC Transport',
        whenToUse: 'Live VoIP/Zoom audio, FPS multiplayer game state snapshots, DNS queries.',
        whenToAvoid: 'Enterprise corporate networks with strict UDP firewalls blocking port 443 QUIC (always keep HTTP/2 TCP fallback!).',
        alternative: 'QUIC / WebSocket TCP fallback',
      },
    ],
    scaleBenchmarks: [
      { label: 'TCP vs UDP Header', value: '20 B vs 8 B', note: 'UDP eliminates handshake RTT and per-connection state if unencrypted' },
      { label: 'QUIC Handoff Overhead', value: '0-RTT Roaming', note: 'Connection ID avoids full TCP+TLS renegotiation moving WiFi -> 5G' },
    ],
    youtubeLinks: [
      {
        title: 'Layering in Computer Networks (Encapsulation & Multiplexing)',
        channel: 'Neso Academy',
        url: 'https://www.youtube.com/watch?v=FewtLNsjtRA',
        focus: 'Port demultiplexing and transport service semantics in layered networks',
      },
      {
        title: 'Basics of Port Addressing (TCP vs UDP Sockets)',
        channel: 'Neso Academy',
        url: 'https://www.youtube.com/watch?v=AroUUkB-lsA',
        focus: 'Ephemeral ports, well-known service ports & socket tuple bindings',
      },
      {
        title: 'How does the Kernel manage backend Connections?',
        channel: 'Hussein Nasser',
        url: 'https://www.youtube.com/watch?v=Mc7hAjgFBvY',
        focus: 'Kernel accept queues, receive buffers & how transport protocols behave under load',
      },
    ],
    rapidQA: [
      {
        id: 'cs-net-udp-q1',
        question: 'Why do live video calls (Zoom/WebRTC) and competitive games prefer UDP over TCP even though UDP can lose packets?',
        answer:
          'Old voice/frame packets become useless once 150ms passes. TCP pauses the entire socket buffer retransmitting missed bytes causing huge audio freeze spikes, whereas UDP delivers fresh frames immediately and lets codecs mask minor loss.',
      },
      {
        id: 'cs-net-udp-q2',
        question: 'Explain Head-of-Line (HoL) Blocking in HTTP/2 over TCP and how QUIC (HTTP/3) resolves it.',
        answer:
          'HTTP/2 multiplexes dozens of logical requests over ONE kernel TCP socket; if one TCP segment drops, kernel TCP freezes delivery of ALL HTTP/2 streams waiting for that segment retransmission. QUIC tracks each stream independently in user space over UDP so other streams deliver unimpeded.',
      },
      {
        id: 'cs-net-udp-q3',
        question: 'Why does a QUIC stream survive switching cleanly from home Wi-Fi to cellular 5G while TCP drops?',
        answer:
          'TCP identifies connections strictly by 4-tuple `(clientIP, port, serverIP, port)`, so changing client IP invalidates the socket. QUIC authenticates sessions by a cryptographic `Connection ID` independent of underlying IP.',
      },
      {
        id: 'cs-net-udp-q4',
        question: 'Why does QUIC implement congestion control inside user-space application libraries rather than relying on the OS kernel?',
        answer:
          'OS kernel TCP stacks deploy slowly (taking years across Windows/macOS/Android devices); user-space QUIC allows browsers and apps to roll out BBR/loss updates instantaneously.',
      },
      {
        id: 'cs-net-udp-q5',
        question: 'Why must production CDNs always serve HTTP/2 over TCP as a fallback alongside HTTP/3 over UDP?',
        answer:
          'Many corporate/hotel firewalls throttle or drop outbound UDP port 443 traffic to thwart DDoS/tunnels—browsers race ("Happy Eyeballs") UDP QUIC and TCP seamlessly.',
      },
    ],
    practicePrompt: 'Walk through how a user scrolling an image grid on flaky 4G experiences different tail latency across HTTP/1.1, HTTP/2, and HTTP/3.',
  },
  {
    id: 'cs-net-http-evolution',
    domain: 'cs-concepts',
    title: 'HTTP/1.1 -> HTTP/2 -> HTTP/3, WebSockets & SSE',
    subtitle: 'Keep-Alive pipelines, binary HPACK multiplexing, QUIC 0-RTT & real-time push channels',
    level: 'intermediate',
    track: 'core-cs',
    subTrack: 'networks',
    isOptional: false,
    estimatedMinutes: 16,
    moduleId: MODULE_ID,
    moduleTitle: MODULE_TITLE,
    moduleOrder: MODULE_ORDER,
    subtopicOrder: 4,
    summary:
      'Web transport evolved from HTTP/1.1 browser 6-socket workarounds to HTTP/2 binary header compression & multiplexing, then to HTTP/3 QUIC eliminating TCP HoL stalls—while WebSockets and SSE power persistent real-time server pushes.',
    studyNotes: {
      coreDeepDive: [
        'HTTP/1.1 suffers application-level HoL blocking: a keep-alive TCP socket serves one response strictly after the prior completes (pipelining failed due to buggy proxies), forcing browsers to open 6 parallel TCP connections per origin (paying 6x TCP+TLS handshakes!).',
        'HTTP/2 introduces a binary framing layer multiplexing dozens of interleaved full-duplex `Streams` over ONE TCP socket + HPACK static/dynamic header compression (making domain-sharding anti-patterns unnecessary!).',
        'Real-Time Push options: SSE (`text/event-stream`) streams unidirectional UTF-8 events natively over standard HTTP with automatic browser `Last-Event-ID` reconnect; WebSockets (`101 Switching Protocols`) upgrade to full-duplex binary/text frames needed for multiplayer/chat.',
      ],
      capacityAndScale: [
        'HTTP/3 merges TCP + TLS 1.3 into a 1-RTT initial handshake (and 0-RTT session resumption for returning clients via pre-shared TLS ticket—careful: 0-RTT is replayable so allow only idempotent GETs on 0-RTT!).',
        'Each open WebSocket connection pins stateful file descriptor + memory buffers on terminating backend pods, requiring sticky L7 routing or Redis Pub/Sub fanout across pods.',
      ],
      failureModes: [
        'Retrying non-idempotent POST requests aggressively on HTTP 502/504 timeouts without `Idempotency-Key` headers double-charges payments or creates duplicate orders.',
        'Deploying gRPC directly from browser clients without Envoy/gRPC-Web proxies fails because raw HTTP/2 trailers lack native fetch API support.',
      ],
    },
    diagramSvg: getCsDiagramSvg('cs-net-http-evolution'),
    architectureFlow: [
      'HTTP/1.1: Plaintext headers + single sequential request/response per connection (6-socket browser cap).',
      'HTTP/2: Binary frames (`HEADERS`, `DATA`), HPACK table compression & stream multiplexing over single TCP.',
      'HTTP/3: Same semantics over UDP/QUIC (`QPACK` independent streams + integrated TLS 1.3 1-RTT/0-RTT).',
      'Real-time apps upgrade to `wss://` WebSocket (bi-directional chat/collab) or `Accept: text/event-stream` SSE (AI tokens, tickers).',
    ],
    tradeOffs: [
      {
        topic: 'Server-Sent Events (SSE) vs WebSockets',
        whenToUse: 'SSE for server->client live dashboards, LLM token streaming, notifications (works cleanly through corporate HTTP proxies + native reconnect).',
        whenToAvoid: 'High-frequency bi-directional client->server binary audio/gaming messages.',
        alternative: 'WebSockets (`wss://`) or WebRTC DataChannels',
      },
      {
        topic: 'HTTP Keep-Alive Pooling vs Ephemeral Connections',
        whenToUse: 'Always enable keep-alive pooling between services/ALB/DBs to amortize TCP/TLS handshakes.',
        whenToAvoid: 'Wait for rare broken idle middlebox timeouts unless configured with idle-timeout < NAT/ALB timeout (avoid TCP reset races!).',
        alternative: 'Server idle timeout slightly > LB idle timeout',
      },
    ],
    scaleBenchmarks: [
      { label: 'HTTP/1.1 Socket Cap', value: '6 conns / host', note: 'Browsers cap TCP connections per origin; HTTP/2 uses 1 multiplexed conn' },
      { label: 'QUIC Startup Latency', value: '1-RTT cold / 0-RTT warm', note: 'Fuses transport + TLS 1.3 handshake cleanly vs TCP+TLS 2-3 RTT' },
    ],
    youtubeLinks: [
      {
        title: 'System Design Question 003: Connection Pooling (HTTP Keep-Alive)',
        channel: 'Engineering Digest',
        url: 'https://www.youtube.com/watch?v=eZrIrYWF5Uc',
        focus: 'Why reusing TCP+TLS connections cuts latency & ephemeral port pressure cleanly',
      },
      {
        title: 'Frame Formats (Networking ep 6)',
        channel: 'Ben Eater',
        url: 'https://www.youtube.com/watch?v=1XrRT0CmzYw',
        focus: 'Binary protocol framing concepts behind HTTP/2 and QUIC wire formats',
      },
      {
        title: 'Computer Networks Full Playlist (HTTP & App Protocols)',
        channel: 'Neso Academy',
        url: 'https://www.youtube.com/playlist?list=PLBlnK6fEyqRgMCUAG0XRw78UA8qnv6jEx',
        focus: 'HTTP persistent vs non-persistent connections & RTT delay math',
      },
    ],
    rapidQA: [
      {
        id: 'cs-net-http-q1',
        question: 'Compare HTTP/1.1 vs HTTP/2 vs HTTP/3 succinctly.',
        answer:
          'HTTP/1.1 sends text headers serially over 1 TCP socket per active request (6-conn browser cap). HTTP/2 multiplexes compressed binary streams (`HPACK`) over 1 TCP socket (still suffers TCP packet-loss HoL). HTTP/3 moves streams to UDP+QUIC (`QPACK`) removing cross-stream HoL and cutting handshake RTT.',
      },
      {
        id: 'cs-net-http-q2',
        question: 'Why did teams "domain shard" (`static1.cdn`, `static2.cdn`) in HTTP/1.1, and why does that HURT performance in HTTP/2?',
        answer:
          'HTTP/1.1 browsers capped sockets at 6 per hostname, so sharding tricked browsers into opening 24+ sockets. Under HTTP/2, splitting origins wastes extra DNS+TLS handshakes and breaks unified HPACK header compression and TCP congestion sharing.',
      },
      {
        id: 'cs-net-http-q3',
        question: 'When is Server-Sent Events (SSE) strictly better than WebSockets?',
        answer:
          'When updates flow 99% server -> client (LLM streaming tokens, stock tickers, notifications): SSE runs over ordinary HTTP/2 multiplexing, handles auto-reconnect + `Last-Event-ID` natively, and passes stricter proxies cleanly.',
      },
      {
        id: 'cs-net-http-q4',
        question: 'Why should POST payment requests NEVER rely automatically on QUIC 0-RTT early data without safeguards?',
        answer:
          'QUIC/TLS 1.3 `0-RTT` data lacks replay protection across distributed edge servers—an active network attacker can replay an intercepted 0-RTT packet unless endpoints reject non-idempotent POSTs or enforce single-use nonces.',
      },
      {
        id: 'cs-net-http-q5',
        question: 'What subtle production bug happens when an origin server closes an idle Keep-Alive HTTP socket slightly BEFORE the Load Balancer expects?',
        answer:
          'A `502 Bad Gateway` race condition: the LB reuses the pooled connection just as the backend sends FIN, colliding on the wire. Always configure backend `keepAliveTimeout` strictly GREATER (e.g., 65s vs 60s) than LB idle timeout!',
      },
    ],
    practicePrompt: 'Design real-time chat vs live AI token streaming and justify WebSockets vs SSE + HTTP/2 for each.',
  },
  {
    id: 'cs-net-tls-dns',
    domain: 'cs-concepts',
    title: 'DNS Resolution, Anycast Routing & TLS 1.3 Handshake / PKI',
    subtitle: 'Recursive/Authoritative hierarchy, TTL propagation, ECDHE Forward Secrecy & X.509 trust chains',
    level: 'intermediate',
    track: 'core-cs',
    subTrack: 'networks',
    isOptional: false,
    estimatedMinutes: 17,
    moduleId: MODULE_ID,
    moduleTitle: MODULE_TITLE,
    moduleOrder: MODULE_ORDER,
    subtopicOrder: 5,
    summary:
      'Every HTTPS request begins by translating human hostnames via cached/Anycast DNS hierarchies and verifying server identity + ephemeral Forward-Secret keys cleanly inside a 1-RTT TLS 1.3 handshake.',
    studyNotes: {
      coreDeepDive: [
        'DNS Lookup path checks Browser Cache -> OS `/etc/hosts` & stub resolver -> ISP/Public Recursive Resolver (`1.1.1.1`/`8.8.8.8` via Anycast BGP nearest POP) -> Root Server (`.`) -> TLD (`com`) -> Authoritative NS returning `A`/`AAAA`/`CNAME` records bounded by TTL.',
        'TLS 1.3 cuts handshake overhead from TLS 1.2 (2-RTT) to 1-RTT: `ClientHello` speculatively embeds ECDHE `KeyShare` upfront; `ServerHello` responds immediately with its `KeyShare` + signed X.509 certificate chain (`Root CA -> Intermediate -> Leaf`), switching straight to encrypted AEAD (`AES-GCM` / `ChaCha20-Poly1305`) application data.',
        'All TLS 1.3 cipher suites enforce Ephemeral Diffie-Hellman (ECDHE) guaranteeing Perfect Forward Secrecy (PFS): leaking the server private RSA/ECDSA key years later CANNOT decrypt recorded past traffic.',
      ],
      capacityAndScale: [
        'Long DNS TTLs (1h-24h) offload origin NS queries and minimize user DNS miss latency, but delay emergency failover IPs; pre-lower TTLs to `30-60s` 24 hours BEFORE planned infrastructure migrations!',
        'TLS Session Tickets / Resumption + OCSP Stapling allow returning clients to authenticate certs offline and skip slow CA revocation checks safely.',
      ],
      failureModes: [
        'DNS `CNAME` records cannot live at zone apex (`example.com`) alongside `MX`/`NS` records—providers use proprietary `ALIAS` / `ANAME` flattening dynamically.',
        'TLS MITM or expired Intermediate CA certs fail browsers abruptly cleanly—automate zero-downtime ACME (`Let’s Encrypt`) renewals + monitor cert expiry days proactively.',
      ],
    },
    diagramSvg: getCsDiagramSvg('cs-net-tls-dns'),
    architectureFlow: [
      'Client queries local OS & Recursive Resolver (`UDP/DoH`); cache miss traverses Root -> `.com` TLD -> Authoritative NS.',
      'Anycast BGP routes DNS / CDN IP directly to geographically nearest POP.',
      'Client sends `ClientHello` + ECDHE public share + SNI hostname over TCP.',
      'Server picks cipher, verifies domain X.509 signature via Root CA store, derives symmetric AEAD keys with PFS, and starts encrypted HTTP.',
    ],
    tradeOffs: [
      {
        topic: 'Short DNS TTL (30-60s) vs Long DNS TTL (1-24h)',
        whenToUse: 'Short TTL before planned migrations or active-passive failover records; Long TTL for stable CDN CNAMEs cutting tail latency.',
        whenToAvoid: '0-second TTLs pounding authoritative servers (plus ignored by stubborn local OS resolvers!).',
        alternative: 'Health-checked BGP Anycast routing avoiding DNS propagation delays completely',
      },
      {
        topic: 'TLS 1.3 (ECDHE PFS) vs Legacy TLS 1.2 Static RSA',
        whenToUse: 'TLS 1.3 universally: cuts 1 RTT, strips broken RC4/SHA1/static RSA key exchange cleanly.',
        whenToAvoid: 'Legacy embedded devices lacking TLS 1.3 support (allow hardened TLS 1.2 ECDHE fallback only).',
        alternative: 'Mutual TLS (mTLS) for zero-trust service-to-service mesh auth',
      },
    ],
    scaleBenchmarks: [
      { label: 'TLS 1.3 vs TLS 1.2', value: '1-RTT vs 2-RTT', note: 'Saves full network round-trip on every new connection' },
      { label: 'Cache Hit Ratio (DNS)', value: '>95% local/ISP', note: 'Most lookups finish at <5-15ms Recursive POP without Root hit' },
    ],
    youtubeLinks: [
      {
        title: 'Basics of IP Addressing & Routing',
        channel: 'Neso Academy',
        url: 'https://www.youtube.com/watch?v=Kx6i9gwNS3w',
        focus: 'How DNS IP targets map onto hierarchical network prefixes globally',
      },
      {
        title: 'ARP: Mapping between IP and Ethernet (Networking ep 9)',
        channel: 'Ben Eater',
        url: 'https://www.youtube.com/watch?v=aamG4-tH_m8',
        focus: 'First-principles packet trace of local name/address resolution on LANs',
      },
      {
        title: 'Lec-15: Routers in Computer Networks (L2/L3 Routing)',
        channel: 'Gate Smashers',
        url: 'https://www.youtube.com/watch?v=JhBnOamc_8s',
        focus: 'Routing decisions carrying DNS & HTTPS packets toward edge destinations',
      },
    ],
    rapidQA: [
      {
        id: 'cs-net-tls-q1',
        question: 'Trace every network step cleanly when a user types `https://api.devtrack.dev` with a cold browser & resolver cache.',
        answer:
          'OS queries Recursive Resolver -> misses cache -> queries Root `.` NS (returns `.dev` NS) -> queries `.dev` TLD NS (returns `devtrack.dev` Auth NS) -> Auth NS returns `A/AAAA` IP -> Browser opens TCP 3-way handshake -> completes 1-RTT TLS 1.3 handshake checking X.509 cert + ECDHE -> sends encrypted HTTP GET.',
      },
      {
        id: 'cs-net-tls-q2',
        question: 'How does TLS 1.3 cut the handshake from 2 RTT (TLS 1.2) down to 1 RTT?',
        answer:
          'TLS 1.3 drops weak cipher negotiation and sends the client’s ECDHE key-exchange `KeyShare` speculatively inside the very first `ClientHello` message, allowing the server to compute shared session keys and start replying encrypted on the very first turn.',
      },
      {
        id: 'cs-net-tls-q3',
        question: 'Why does HTTPS use asymmetric RSA/ECDSA ONLY during the handshake, then switch to symmetric AES-GCM?',
        answer:
          'Asymmetric public-key signatures/key-exchange prove identity cleanly without pre-shared secrets, while symmetric AES-GCM encryption runs orders of magnitude faster (hardware AES-NI) for bulk streaming traffic.',
      },
      {
        id: 'cs-net-tls-q4',
        question: 'What is Perfect Forward Secrecy (PFS) and why does it protect recorded traffic?',
        answer:
          'Each session negotiates short-lived ephemeral ECDHE keys discarded cleanly afterward; even if an attacker steals the server private certificate key years later, they cannot retroactively derive past session encryption keys.',
      },
      {
        id: 'cs-net-tls-q5',
        question: 'What is SNI (Server Name Indication) in TLS and why do multi-tenant CDNs depend on it?',
        answer:
          'SNI carries the target hostname (`api.siteA.com` vs `api.siteB.com`) in plaintext inside `ClientHello` so one shared LB/CDN IP knows which X.509 TLS certificate to present before decryption starts.',
      },
    ],
    practicePrompt: 'Walk through how TLS Root CA -> Intermediate CA -> Leaf Certificate verification fails when a server forgets to bundle the Intermediate CA.',
  },
];
