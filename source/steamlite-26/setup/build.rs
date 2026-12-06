use std::{env, fs, path::{Path, PathBuf}};
// The installer is packed inside this program. tools/build-setup.js sets SETUP_PAYLOAD (the NSIS installer), SETUP_EXPECTED (bytes it unpacks) and SETUP_LABEL (shown version).
fn main() {
    let dst = PathBuf::from(env::var("OUT_DIR").unwrap()).join("payload.exe");
    println!("cargo:rerun-if-env-changed=SETUP_PAYLOAD");
    println!("cargo:rerun-if-env-changed=SETUP_EXPECTED");
    println!("cargo:rerun-if-env-changed=SETUP_LABEL");
    match env::var("SETUP_PAYLOAD") {
        Ok(p) if Path::new(&p).exists() => { println!("cargo:rerun-if-changed={p}"); fs::copy(&p, &dst).unwrap(); }
        _ => { fs::write(&dst, b"").unwrap(); }
    }
    println!("cargo:rustc-env=SETUP_EXPECTED={}", env::var("SETUP_EXPECTED").unwrap_or_else(|_| "95000000".into()));
    println!("cargo:rustc-env=SETUP_LABEL={}", env::var("SETUP_LABEL").unwrap_or_else(|_| "dev".into()));
    tauri_build::build()
}
