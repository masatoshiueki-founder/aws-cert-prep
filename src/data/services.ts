export interface AWSService {
  id: string
  name: string
  category: string
  emoji: string
  tagline: string
  keyFacts: string[]
  useCases: string[]
  commonMistake: string
  vs?: { name: string; difference: string }[]
}

export const awsServices: AWSService[] = [
  {
    id: 's3',
    name: 'Amazon S3',
    category: 'Storage',
    emoji: '🪣',
    tagline: 'Object storage with 11 nines durability',
    keyFacts: [
      '99.999999999% (11 9s) durability',
      'Max object size: 5 TB (multipart upload for > 5 GB)',
      'Default max 100 buckets per account (can increase)',
      'Bucket names are globally unique',
      'Strong read-after-write consistency (since Dec 2020)',
    ],
    useCases: ['Static website hosting', 'Data lake', 'Backup & archive', 'Log storage', 'Artifacts & binaries'],
    commonMistake: 'Confusing storage classes: S3 Standard-IA has a 30-day minimum charge. Use S3 One Zone-IA only for reproducible data (single AZ).',
    vs: [
      { name: 'EBS', difference: 'EBS is block storage attached to one EC2 instance. S3 is object storage accessible via HTTP from anywhere.' },
      { name: 'EFS', difference: 'EFS is a shared file system mountable by multiple EC2 instances (NFS). S3 is object storage with an API.' },
    ],
  },
  {
    id: 'ec2',
    name: 'Amazon EC2',
    category: 'Compute',
    emoji: '💻',
    tagline: 'Scalable virtual servers in the cloud',
    keyFacts: [
      'Spot Instances: up to 90% cheaper than On-Demand',
      'Reserved Instances: up to 72% savings (1-year) or 66% (Compute Savings Plans)',
      'Placement Groups: Cluster (low latency) | Spread (fault isolation) | Partition (large distributed)',
      'Hibernate: saves RAM to EBS, resumes fast',
      'Instance metadata: http://169.254.169.254/latest/meta-data/',
    ],
    useCases: ['Web servers', 'Batch processing', 'Dev/test environments', 'HPC workloads', 'GPU-based ML training'],
    commonMistake: 'On-Demand is only cheaper than Reserved for workloads running < 30% of the time. For steady-state 24/7 workloads, Reserved or Savings Plans are always cheaper.',
    vs: [
      { name: 'Lambda', difference: 'Lambda is serverless (no server management, scales to 0). EC2 gives full control but requires management. Lambda max 15 min; EC2 runs indefinitely.' },
      { name: 'ECS/Fargate', difference: 'Fargate runs containers without managing EC2 instances. EC2 launch type gives you control over the underlying host.' },
    ],
  },
  {
    id: 'rds',
    name: 'Amazon RDS',
    category: 'Database',
    emoji: '🗄️',
    tagline: 'Managed relational database (OLTP)',
    keyFacts: [
      'Supports MySQL, PostgreSQL, MariaDB, Oracle, SQL Server, and Aurora',
      'Multi-AZ: synchronous standby (for HA, NOT for read scaling)',
      'Read Replicas: asynchronous replication (for read scaling)',
      'Automated backups retained 1–35 days; manual snapshots kept until deleted',
      'Encryption at rest uses KMS; must be enabled at creation time',
    ],
    useCases: ['OLTP applications', 'E-commerce databases', 'SaaS backends', 'ERP systems'],
    commonMistake: 'Multi-AZ standby cannot be read from — it only serves HA failover. Create Read Replicas to offload reads.',
    vs: [
      { name: 'Aurora', difference: 'Aurora is AWS\'s cloud-native relational DB — 5x faster than MySQL, auto-scales storage to 128 TB, 6 copies across 3 AZs. More expensive but higher performance.' },
      { name: 'DynamoDB', difference: 'DynamoDB is NoSQL (key-value/document). Use RDS for complex JOINs and ACID transactions; DynamoDB for single-table access patterns at massive scale.' },
    ],
  },
  {
    id: 'lambda',
    name: 'AWS Lambda',
    category: 'Compute',
    emoji: 'λ',
    tagline: 'Run code without provisioning servers',
    keyFacts: [
      'Max execution time: 15 minutes',
      'Max memory: 10,240 MB (scales CPU proportionally)',
      'Max deployment package: 50 MB (zip) / 250 MB (unzipped)',
      'Concurrency limit: 1,000 per region by default (can be increased)',
      'Provisioned Concurrency eliminates cold starts',
    ],
    useCases: ['API backends (with API Gateway)', 'Event-driven processing', 'Scheduled jobs (with EventBridge)', 'S3 trigger processing', 'Stream processing (Kinesis/DynamoDB Streams)'],
    commonMistake: 'Lambda cannot run tasks longer than 15 minutes. For long-running jobs use ECS Fargate, EC2, or Step Functions with activity tasks.',
    vs: [
      { name: 'EC2', difference: 'EC2 is for long-running or stateful workloads. Lambda is stateless and scales automatically to zero.' },
      { name: 'Fargate', difference: 'Fargate runs Docker containers (useful for multi-step processes > 15 min). Lambda runs individual function code.' },
    ],
  },
  {
    id: 'vpc',
    name: 'Amazon VPC',
    category: 'Networking',
    emoji: '🌐',
    tagline: 'Isolated virtual network in the cloud',
    keyFacts: [
      'Default VPC exists in every region (172.31.0.0/16)',
      'CIDR blocks: /16 (65,536 IPs) to /28 (16 IPs)',
      'AWS reserves 5 IPs per subnet (first 4 + last 1)',
      'Security Groups: stateful, instance level. NACLs: stateless, subnet level.',
      'VPC Peering: non-transitive. Transit Gateway: hub-and-spoke for many VPCs.',
    ],
    useCases: ['Network isolation', 'Hybrid cloud (VPN/Direct Connect)', 'Multi-tier application segmentation'],
    commonMistake: 'Security Groups are stateful (return traffic allowed automatically). NACLs are stateless — you need explicit rules for both inbound AND outbound.',
    vs: [
      { name: 'Security Group', difference: 'Security Group = instance-level firewall, stateful. Only allow rules. NACL = subnet-level, stateless. Allow AND deny rules.' },
    ],
  },
  {
    id: 'cloudfront',
    name: 'Amazon CloudFront',
    category: 'Networking',
    emoji: '⚡',
    tagline: 'Global CDN with 400+ edge locations',
    keyFacts: [
      '400+ Points of Presence worldwide',
      'Can cache both static and dynamic content',
      'Signed URLs/Cookies for private content',
      'Origin can be S3, ALB, EC2, or custom HTTP server',
      'Integrates with AWS WAF and Shield for DDoS protection',
    ],
    useCases: ['Static asset delivery', 'Video streaming', 'API acceleration', 'DDoS mitigation', 'Geo-restriction'],
    commonMistake: 'CloudFront cache invalidation is not free and not instant. Use versioned file names (e.g., main.v2.js) instead of invalidating cache for static assets.',
    vs: [
      { name: 'Global Accelerator', difference: 'CloudFront caches content at edge. Global Accelerator routes TCP/UDP traffic over AWS backbone without caching — better for dynamic or gaming workloads.' },
    ],
  },
  {
    id: 'sqs',
    name: 'Amazon SQS',
    category: 'Messaging',
    emoji: '📬',
    tagline: 'Fully managed message queue for decoupling',
    keyFacts: [
      'Standard queue: at-least-once delivery, best-effort ordering',
      'FIFO queue: exactly-once processing, strict ordering, up to 3,000 msgs/sec',
      'Max message size: 256 KB (use S3 + SQS extended client for larger)',
      'Visibility timeout: default 30 sec, max 12 hours',
      'Max retention: 14 days',
    ],
    useCases: ['Decoupling microservices', 'Work queues', 'Fan-out with SNS', 'Dead-letter queues for failures'],
    commonMistake: 'SQS does not push messages — consumers must poll. For push-based delivery use SNS. For fan-out (one message → many consumers) use SNS → SQS fan-out pattern.',
    vs: [
      { name: 'SNS', difference: 'SNS is a pub/sub service that pushes to many subscribers. SQS is a queue that holds messages for polling consumers. Often used together (SNS → SQS fan-out).' },
      { name: 'Kinesis', difference: 'Kinesis is for real-time streaming (millions of records/sec, ordered, replay). SQS is for asynchronous decoupling (at-least-once, simpler).' },
    ],
  },
  {
    id: 'iam',
    name: 'AWS IAM',
    category: 'Security',
    emoji: '🔐',
    tagline: 'Identity and access management for AWS',
    keyFacts: [
      'Policies are evaluated: explicit Deny > explicit Allow > implicit Deny',
      'Permission Boundaries limit max permissions of an IAM entity',
      'Resource-based policies (e.g., S3 bucket policy) can grant cross-account access',
      'IAM Roles issue temporary credentials via STS AssumeRole',
      'Best practice: never use root; use least-privilege roles',
    ],
    useCases: ['User/group access control', 'Service-to-service permissions', 'Cross-account access', 'Federated identity (SSO)'],
    commonMistake: 'An explicit Deny in any attached policy always overrides any Allow — even if another policy explicitly allows the action.',
    vs: [],
  },
  {
    id: 'dynamodb',
    name: 'Amazon DynamoDB',
    category: 'Database',
    emoji: '⚡',
    tagline: 'Serverless NoSQL database with single-digit ms latency',
    keyFacts: [
      'Partition key distributes data; hot partitions cause throttling',
      'On-demand mode scales automatically; provisioned mode requires capacity planning',
      'DAX: in-memory cache for DynamoDB (microsecond reads)',
      'DynamoDB Streams: ordered log of changes (24h retention)',
      'Global Tables: multi-region, multi-active replication',
    ],
    useCases: ['Session stores', 'Shopping carts', 'Gaming leaderboards', 'IoT device state', 'High-traffic key-value lookups'],
    commonMistake: 'Choosing a low-cardinality partition key (e.g., status: "active"/"inactive") creates hot partitions. Always choose high-cardinality keys (user_id, order_id, UUID).',
    vs: [
      { name: 'RDS', difference: 'RDS is for complex relational queries (JOINs, aggregations). DynamoDB is for simple, high-throughput key-value/document access at any scale.' },
    ],
  },
  {
    id: 'elb',
    name: 'Elastic Load Balancing',
    category: 'Networking',
    emoji: '⚖️',
    tagline: 'Distribute traffic across targets automatically',
    keyFacts: [
      'ALB (Application): HTTP/HTTPS, Layer 7, path/host routing, WebSocket',
      'NLB (Network): TCP/UDP, Layer 4, ultra-low latency, static IP',
      'CLB (Classic): legacy, avoid for new deployments',
      'ALB supports Lambda as targets',
      'NLB can handle millions of requests per second',
    ],
    useCases: ['Web application traffic distribution', 'Microservices routing (ALB)', 'High-performance TCP/UDP (NLB)', 'Blue/green deployments'],
    commonMistake: 'ALB cannot assign a static IP. If you need a static IP (e.g., for firewall rules), use NLB or put NLB in front of ALB.',
    vs: [
      { name: 'ALB vs NLB', difference: 'ALB is for HTTP/S traffic with content-based routing. NLB is for any TCP/UDP, lowest latency, static IP support.' },
    ],
  },
]
