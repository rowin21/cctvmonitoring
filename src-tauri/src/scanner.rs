use std::net::{IpAddr, Ipv4Addr, SocketAddr};
use std::sync::Arc;
use std::time::Duration;
use tokio::net::TcpStream;
use tokio::sync::Semaphore;

#[derive(serde::Serialize, Clone, Debug)]
pub struct ScanResult {
    pub ip: String,
    pub port: u16,
    pub open: bool,
}

// Check if IP is in private ranges (RFC 1918)
fn is_private_ip(ip: IpAddr) -> bool {
    match ip {
        IpAddr::V4(ip4) => {
            ip4.is_loopback()
                || ip4.is_private()
                || ip4.octets()[0] == 10
                || (ip4.octets()[0] == 172 && ip4.octets()[1] >= 16 && ip4.octets()[1] <= 31)
                || (ip4.octets()[0] == 192 && ip4.octets()[1] == 168)
        }
        _ => false,
    }
}

// Convert a basic CIDR string (e.g. 192.168.1.0/24) into a vector of IP addresses
fn parse_cidr(cidr_str: &str) -> Result<Vec<IpAddr>, String> {
    let parts: Vec<&str> = cidr_str.split('/').collect();
    if parts.is_empty() {
        return Err("Invalid CIDR format".to_string());
    }

    let base_ip: Ipv4Addr = parts[0]
        .parse()
        .map_err(|e| format!("Invalid base IP: {}", e))?;
    
    let prefix: u32 = if parts.len() == 2 {
        parts[1].parse().map_err(|e| format!("Invalid prefix: {}", e))?
    } else {
        32
    };

    if prefix > 32 {
        return Err("Prefix cannot exceed 32".to_string());
    }

    let ip_u32 = u32::from(base_ip);
    let mask = if prefix == 0 { 0 } else { !0u32 << (32 - prefix) };
    let start_ip = ip_u32 & mask;
    let end_ip = ip_u32 | !mask;

    let mut ips = Vec::new();
    for i in start_ip..=end_ip {
        let ip = Ipv4Addr::from(i);
        ips.push(IpAddr::V4(ip));
    }

    Ok(ips)
}

pub async fn scan_cidr(
    cidr_range: &str,
    ports: Vec<u16>,
    concurrency: usize,
    timeout_ms: u64,
) -> Result<Vec<ScanResult>, String> {
    let ips = parse_cidr(cidr_range)?;
    let semaphore = Arc::new(Semaphore::new(concurrency));
    let timeout = Duration::from_millis(timeout_ms);
    let mut tasks = Vec::new();

    for ip in ips {
        // Safety lock: Reject scanning public WAN spaces
        if !is_private_ip(ip) {
            continue;
        }

        for &port in &ports {
            let sem_clone = semaphore.clone();
            tasks.push(tokio::spawn(async move {
                let _permit = sem_clone.acquire().await.unwrap();
                let addr = SocketAddr::new(ip, port);
                
                // Attempt connection with timeout constraint
                let is_open = tokio::time::timeout(timeout, TcpStream::connect(&addr))
                    .await
                    .map(|res| res.is_ok())
                    .unwrap_or(false);

                ScanResult {
                    ip: ip.to_string(),
                    port,
                    open: is_open,
                }
            }));
        }
    }

    let mut results = Vec::new();
    for task in tasks {
        if let Ok(res) = task.await {
            if res.open {
                results.push(res);
            }
        }
    }

    Ok(results)
}
