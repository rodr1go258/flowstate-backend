package mailer

import (
	"errors"
	"fmt"
	"mime"
	"net/smtp"
	"strings"
)

type Mailer interface {
	SendVerificationCode(to, code string) error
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
