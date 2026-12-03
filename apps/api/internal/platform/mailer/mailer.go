package mailer

import (
	"bytes"
	"encoding/json"
	"errors"
	"fmt"
	"io"
	"mime"
	"net/http"
	"net/smtp"
	"strings"
	"time"
)

type Mailer interface {
	SendVerificationCode(to, code string) error
}

// HTTPMailer delegates delivery to an HTTPS endpoint. Some hosts block
// outbound SMTP, so the API sends the code to the web app, which delivers it.
type HTTPMailer struct {
	url    string
	secret string
	client *http.Client
}

func NewHTTPMailer(url, secret string) *HTTPMailer {
	return &HTTPMailer{
		url:    url,
		secret: secret,
		client: &http.Client{Timeout: 30 * time.Second},
	}
}

func (m *HTTPMailer) SendVerificationCode(to, code string) error {
	if m == nil || m.url == "" || m.secret == "" {
		return errors.New("http mailer not configured")
	}

	payload, err := json.Marshal(map[string]string{"email": to, "code": code, "secret": m.secret})
	if err != nil {
		return err
	}

	var lastErr error
	for attempt := 0; attempt < 2; attempt++ {
		resp, err := m.client.Post(m.url, "application/json", bytes.NewReader(payload))
		if err != nil {
			lastErr = err
			continue
		}
		body, _ := io.ReadAll(io.LimitReader(resp.Body, 1024))
		resp.Body.Close()

		if resp.StatusCode >= 200 && resp.StatusCode < 300 {
			return nil
		}
		lastErr = fmt.Errorf("email delivery failed: status %d: %s", resp.StatusCode, strings.TrimSpace(string(body)))
		if resp.StatusCode < 500 {
			return lastErr
		}
	}
	return lastErr
}

type SMTPSender struct {
	host string
	port string
	user string
	pass string
	from string
}

func NewSMTPSender(user, pass, from string) *SMTPSender {
	if from == "" {
		from = user
	}
	return &SMTPSender{host: "smtp.gmail.com", port: "587", user: user, pass: pass, from: from}
}

func (s *SMTPSender) SendVerificationCode(to, code string) error {
	if s == nil || s.user == "" || s.pass == "" {
		return errors.New("smtp credentials not configured")
	}

	subject := mime.QEncoding.Encode("UTF-8", "Tu código de verificación de FlowState")
	body := fmt.Sprintf(`<div style="font-family:Arial,sans-serif;color:#1e1e2e">
<p>Tu código de verificación de FlowState es:</p>
<p style="font-size:28px;letter-spacing:6px;font-weight:bold;margin:16px 0">%s</p>
<p>Expira en 5 minutos.</p>
</div>`, code)

	msg := strings.Join([]string{
		"From: FlowState <" + s.from + ">",
		"To: " + to,
		"Subject: " + subject,
		"MIME-Version: 1.0",
		`Content-Type: text/html; charset="UTF-8"`,
		"",
		body,
	}, "\r\n")

	auth := smtp.PlainAuth("", s.user, s.pass, s.host)
	return smtp.SendMail(s.host+":"+s.port, auth, s.from, []string{to}, []byte(msg))
}
