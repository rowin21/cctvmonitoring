use serde::Serialize;

#[derive(Serialize)]
struct PathConfig {
    source: String,
}

pub async fn map_stream(stream_id: &str, rtsp_url: &str) -> Result<String, String> {
    let client = reqwest::Client::new();
    let api_url = format!("http://127.0.0.1:9997/v3/config/paths/add/{}", stream_id);

    let payload = PathConfig {
        source: rtsp_url.to_string(),
    };

    // Call MediaMTX HTTP API to add path dynamically
    let res = client.post(&api_url)
        .json(&payload)
        .send()
        .await
        .map_err(|e| format!("Network request failed: {}", e))?;

    if !res.status().is_success() {
        let status = res.status();
        let err_text = res.text().await.unwrap_or_default();
        return Err(format!("MediaMTX API error: status {}, body: {}", status, err_text));
    }

    // Return the local WebRTC WHEP connection endpoint URL
    let webrtc_whep_url = format!("http://127.0.0.1:8889/{}/whep", stream_id);
    Ok(webrtc_whep_url)
}
