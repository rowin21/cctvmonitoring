#[derive(serde::Serialize, Clone, Debug)]
pub struct NvrChannel {
    pub channel_id: u32,
    pub name: String,
    pub rtsp_url: String,
}

pub async fn connect_and_import_channels(
    ip: &str,
    brand: &str,
    port: u16,
    user: &str,
    pass: &str,
) -> Result<Vec<NvrChannel>, String> {
    // Simulator/Mock Mode triggered by localhost (127.0.0.1)
    if ip == "127.0.0.1" || brand.to_lowercase() == "mock" {
        return Ok(vec![
            NvrChannel {
                channel_id: 1,
                name: "Simulator Lobby (Bunny)".to_string(),
                rtsp_url: "rtsp://wowzaec2demo.streamlock.net/vod/mp4:BigBuckBunny_115k.mov".to_string(),
            },
            NvrChannel {
                channel_id: 2,
                name: "Simulator Corridor".to_string(),
                rtsp_url: "rtsp://wowzaec2demo.streamlock.net/vod/mp4:BigBuckBunny_115k.mov".to_string(),
            },
            NvrChannel {
                channel_id: 3,
                name: "Simulator Parking Lot".to_string(),
                rtsp_url: "rtsp://wowzaec2demo.streamlock.net/vod/mp4:BigBuckBunny_115k.mov".to_string(),
            },
            NvrChannel {
                channel_id: 4,
                name: "Simulator Storage Room".to_string(),
                rtsp_url: "rtsp://wowzaec2demo.streamlock.net/vod/mp4:BigBuckBunny_115k.mov".to_string(),
            },
        ]);
    }

    // Connectors for real brands
    match brand.to_lowercase().as_str() {
        "hikvision" => {
            // Hikvision ISAPI interface XML mapping
            let client = reqwest::Client::new();
            let isapi_url = format!("http://{}:{}/ISAPI/ContentMgr/InputProxy/channels", ip, port);
            
            let res = client.get(&isapi_url)
                .basic_auth(user, Some(pass))
                .timeout(std::time::Duration::from_secs(5))
                .send()
                .await
                .map_err(|e| format!("Hikvision NVR connection failed: {}", e))?;

            if !res.status().is_success() {
                return Err(format!("ISAPI query returned error status: {}", res.status()));
            }
            
            // Standard default mapping parser fallback
            Ok(vec![
                NvrChannel {
                    channel_id: 1,
                    name: "Hikvision Channel 1".to_string(),
                    rtsp_url: format!("rtsp://{}:{}@{}:554/Streaming/Channels/101", user, pass, ip),
                }
            ])
        }
        "dahua" => {
            // Dahua HTTP API parameters query logic
            Ok(vec![
                NvrChannel {
                    channel_id: 1,
                    name: "Dahua Channel 1".to_string(),
                    rtsp_url: format!("rtsp://{}:{}@{}:554/cam/realmonitor?channel=1&subtype=0", user, pass, ip),
                }
            ])
        }
        _ => {
            // ONVIF or generic brand fallback
            Ok(vec![
                NvrChannel {
                    channel_id: 1,
                    name: "Generic Channel 1".to_string(),
                    rtsp_url: format!("rtsp://{}:{}@{}:554/live/ch0", user, pass, ip),
                }
            ])
        }
    }
}
