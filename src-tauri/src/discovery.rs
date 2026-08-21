use std::net::UdpSocket;
use std::time::Duration;
use uuid::Uuid;
use quick_xml::events::Event;
use quick_xml::reader::Reader;

#[derive(serde::Serialize, serde::Deserialize, Debug, Clone)]
pub struct DiscoveredDevice {
    pub address: String,
    pub endpoint: String,
}

pub async fn discover_local_cameras() -> Result<Vec<DiscoveredDevice>, String> {
    let socket = UdpSocket::bind("0.0.0.0:0")
        .map_err(|e| format!("Failed to bind UDP socket: {}", e))?;
    
    socket.set_broadcast(true)
        .map_err(|e| format!("Failed to set socket broadcast: {}", e))?;
    
    socket.set_read_timeout(Some(Duration::from_secs(3)))
        .map_err(|e| format!("Failed to set read timeout: {}", e))?;

    let message_id = Uuid::new_v4().urn().to_string();
    
    // WS-Discovery standard probe payload
    let probe_xml = format!(
        r#"<?xml version="1.0" encoding="utf-8"?>
        <Envelope xmlns:tds="http://www.onvif.org/ver10/device/wsdl" xmlns:dn="http://www.onvif.org/ver10/network/wsdl" xmlns="http://www.w3.org/2003/05/soap-envelope" xmlns:wsa="http://schemas.xmlsoap.org/ws/2004/08/addressing">
            <Header>
                <wsa:MessageID>{}</wsa:MessageID>
                <wsa:To>urn:schemas-xmlsoap.org:ws:2004:08:discovery</wsa:To>
                <wsa:Action>http://schemas.xmlsoap.org/ws/2004/08/discovery/Probe</wsa:Action>
            </Header>
            <Body>
                <Probe xmlns="http://schemas.xmlsoap.org/ws/2004/08/discovery">
                    <Types>dn:NetworkVideoTransmitter</Types>
                </Probe>
            </Body>
        </Envelope>"#,
        message_id
    );

    let multicast_addr = "239.255.255.250:3702";
    socket.send_to(probe_xml.as_bytes(), multicast_addr)
        .map_err(|e| format!("Failed to send multicast Probe: {}", e))?;

    let mut devices = Vec::new();
    let mut buf = [0u8; 8192];

    // Read discovery replies for 3 seconds
    while let Ok((amt, src)) = socket.recv_from(&mut buf) {
        let reply = &buf[..amt];
        if let Some(onvif_endpoint) = parse_probe_match(reply) {
            devices.push(DiscoveredDevice {
                address: src.ip().to_string(),
                endpoint: onvif_endpoint,
            });
        }
    }

    // Deduplicate responses
    devices.sort_by_key(|d| d.address.clone());
    devices.dedup_by_key(|d| d.address.clone());

    Ok(devices)
}

fn parse_probe_match(xml_data: &[u8]) -> Option<String> {
    let xml_str = String::from_utf8_lossy(xml_data);
    let mut reader = Reader::from_str(&xml_str);
    reader.config_mut().trim_text(true);

    let mut buf = Vec::new();
    let mut in_xaddrs = false;

    // Look for SOAP response tag <XAddrs> containing ONVIF service endpoint
    loop {
        match reader.read_event_into(&mut buf) {
            Ok(Event::Start(ref e)) if e.name().as_ref() == b"XAddrs" || e.name().as_ref() == b"d:XAddrs" => {
                in_xaddrs = true;
            }
            Ok(Event::Text(ref e)) if in_xaddrs => {
                let text = e.unescape().ok()?.into_owned();
                // Return first URL endpoint in space-separated list
                return text.split_whitespace().next().map(|s| s.to_string());
            }
            Ok(Event::End(ref e)) if e.name().as_ref() == b"XAddrs" || e.name().as_ref() == b"d:XAddrs" => {
                in_xaddrs = false;
            }
            Ok(Event::Eof) => break,
            Err(_) => break,
            _ => {}
        }
        buf.clear();
    }
    None
}
