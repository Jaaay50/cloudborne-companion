use crate::backend::{
    AuthStatus, BalanceSnapshot, CompanionBackend, LoginOutcome, LoginRequest, TwoFactorRequest,
};
use std::sync::Mutex;

const MOCK_BALANCE: f64 = 48.62;
const MOCK_TODAY_COST: f64 = 1.38;

#[derive(Default)]
struct MockSession {
    email: Option<String>,
    pending_two_factor_email: Option<String>,
}

pub struct MockBackend {
    session: Mutex<MockSession>,
}

impl MockBackend {
    pub fn new() -> Self {
        Self {
            session: Mutex::new(MockSession::default()),
        }
    }

    fn session(&self) -> Result<std::sync::MutexGuard<'_, MockSession>, String> {
        self.session
            .lock()
            .map_err(|_| "本地 Mock 状态不可用，请重启应用。".to_string())
    }
}

impl Default for MockBackend {
    fn default() -> Self {
        Self::new()
    }
}

impl CompanionBackend for MockBackend {
    fn auth_status(&self) -> Result<AuthStatus, String> {
        let session = self.session()?;
        Ok(AuthStatus {
            authenticated: session.email.is_some(),
            email: session.email.clone(),
        })
    }

    fn login(&self, request: LoginRequest) -> Result<LoginOutcome, String> {
        let email = request.email.trim().to_lowercase();
        if !is_plausible_email(&email) {
            return Err("请输入有效的测试邮箱地址。".to_string());
        }
        if request.password.is_empty() || request.password.len() > 4096 {
            return Err("请输入测试密码。".to_string());
        }

        let mut session = self.session()?;
        if email.starts_with("2fa@") {
            session.pending_two_factor_email = Some(email.clone());
            return Ok(LoginOutcome::RequiresTwoFactor {
                user_email_masked: mask_email(&email),
            });
        }

        session.email = Some(email.clone());
        Ok(LoginOutcome::Authenticated {
            email,
            balance: MOCK_BALANCE,
        })
    }

    fn login_two_factor(&self, request: TwoFactorRequest) -> Result<LoginOutcome, String> {
        let _ = request.temp_token;
        let code = request.totp_code.trim();
        if code.len() != 6 || !code.bytes().all(|byte| byte.is_ascii_digit()) {
            return Err("请输入 6 位测试验证码。".to_string());
        }

        let mut session = self.session()?;
        let email = session
            .pending_two_factor_email
            .take()
            .ok_or_else(|| "测试双重验证会话已失效，请重新登录。".to_string())?;
        session.email = Some(email.clone());
        Ok(LoginOutcome::Authenticated {
            email,
            balance: MOCK_BALANCE,
        })
    }

    fn refresh_balance(&self) -> Result<BalanceSnapshot, String> {
        let session = self.session()?;
        let email = session
            .email
            .clone()
            .ok_or_else(|| "尚未登录测试账户。".to_string())?;
        Ok(BalanceSnapshot {
            balance: MOCK_BALANCE,
            today_cost: MOCK_TODAY_COST,
            fetched_at: current_unix_millis().to_string(),
            email,
        })
    }

    fn logout(&self) -> Result<(), String> {
        let mut session = self.session()?;
        *session = MockSession::default();
        Ok(())
    }
}

fn is_plausible_email(email: &str) -> bool {
    email.len() <= 254
        && !email.contains(char::is_whitespace)
        && email.split_once('@').is_some_and(|(local, domain)| {
            !local.is_empty()
                && domain.contains('.')
                && !domain.starts_with('.')
                && !domain.ends_with('.')
        })
}

fn mask_email(email: &str) -> String {
    let Some((local, domain)) = email.split_once('@') else {
        return "测试账户".to_string();
    };
    let first = local.chars().next().unwrap_or('*');
    format!("{}***@{}", first, domain)
}

fn current_unix_millis() -> u128 {
    std::time::SystemTime::now()
        .duration_since(std::time::UNIX_EPOCH)
        .unwrap_or_default()
        .as_millis()
}

#[cfg(test)]
mod tests {
    use super::*;

    #[test]
    fn regular_login_and_balance_use_mock_data() {
        let backend = MockBackend::new();
        let outcome = backend
            .login(LoginRequest {
                email: "dev@example.com".into(),
                password: "test-password".into(),
            })
            .unwrap();
        assert!(matches!(outcome, LoginOutcome::Authenticated { .. }));
        assert_eq!(backend.refresh_balance().unwrap().balance, MOCK_BALANCE);
    }

    #[test]
    fn two_factor_login_is_deterministic() {
        let backend = MockBackend::new();
        let outcome = backend
            .login(LoginRequest {
                email: "2fa@example.com".into(),
                password: "test-password".into(),
            })
            .unwrap();
        assert!(matches!(outcome, LoginOutcome::RequiresTwoFactor { .. }));
        assert!(matches!(
            backend.login_two_factor(TwoFactorRequest {
                temp_token: String::new(),
                totp_code: "123456".into(),
            }),
            Ok(LoginOutcome::Authenticated { .. })
        ));
    }

    #[test]
    fn logout_clears_mock_session() {
        let backend = MockBackend::new();
        backend
            .login(LoginRequest {
                email: "dev@example.com".into(),
                password: "test-password".into(),
            })
            .unwrap();
        backend.logout().unwrap();
        assert!(!backend.auth_status().unwrap().authenticated);
    }
}
