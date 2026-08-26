use serde::{Deserialize, Serialize};

#[derive(Debug, Deserialize)]
pub struct LoginRequest {
    pub email: String,
    pub password: String,
}

#[derive(Debug, Deserialize)]
pub struct TwoFactorRequest {
    pub temp_token: String,
    pub totp_code: String,
}

#[derive(Debug, Serialize)]
#[serde(tag = "kind", rename_all = "snake_case")]
pub enum LoginOutcome {
    Authenticated { email: String, balance: f64 },
    RequiresTwoFactor { user_email_masked: String },
}

#[derive(Debug, Serialize)]
pub struct AuthStatus {
    pub authenticated: bool,
    pub email: Option<String>,
}

#[derive(Clone, Debug, Serialize)]
pub struct BalanceSnapshot {
    pub balance: f64,
    pub today_cost: f64,
    pub fetched_at: String,
    pub email: String,
}

pub trait CompanionBackend: Send + Sync {
    fn auth_status(&self) -> Result<AuthStatus, String>;
    fn login(&self, request: LoginRequest) -> Result<LoginOutcome, String>;
    fn login_two_factor(&self, request: TwoFactorRequest) -> Result<LoginOutcome, String>;
    fn refresh_balance(&self) -> Result<BalanceSnapshot, String>;
    fn logout(&self) -> Result<(), String>;
}
