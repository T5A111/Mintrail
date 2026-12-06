package mailer

import (
	"crypto/tls"
	"errors"
	"fmt"
	"mime"
	"net"
	"net/mail"
	"net/smtp"
	"strings"
)

func extractEnvelopeAddr(from string) string {
	if addr, err := mail.ParseAddress(strings.TrimSpace(from)); err == nil && addr.Address != "" {
		return addr.Address
	}
	return strings.TrimSpace(from)
}

// Config holds optional SMTP credentials stored in SQLite settings.
type Config struct {
	Host string
	Port string
	User string
	Pass string
	From string
}

// Enabled reports whether minimal SMTP settings are present.
func (c Config) Enabled() bool {
	return strings.TrimSpace(c.Host) != "" && strings.TrimSpace(c.From) != ""
}

// Send delivers a plain-text UTF-8 email via SMTP (supporting STARTTLS on 587 and TLS on 465).
func Send(cfg Config, to, subject, body string) error {
	if !cfg.Enabled() {
		return errors.New("SMTP is not configured")
	}
	port := strings.TrimSpace(cfg.Port)
	if port == "" {
		port = "587"
	}
	addr := net.JoinHostPort(strings.TrimSpace(cfg.Host), port)

	fromHeader := strings.TrimSpace(cfg.From)
	fromEnvelope := extractEnvelopeAddr(fromHeader)

	msg := strings.Join([]string{
		fmt.Sprintf("From: %s", fromHeader),
		fmt.Sprintf("To: %s", to),
		fmt.Sprintf("Subject: %s", mime.BEncoding.Encode("utf-8", subject)),
		"MIME-Version: 1.0",
		"Content-Type: text/plain; charset=UTF-8",
		"",
		body,
	}, "\r\n")

	var auth smtp.Auth
	if cfg.User != "" || cfg.Pass != "" {
		auth = smtp.PlainAuth("", cfg.User, cfg.Pass, strings.TrimSpace(cfg.Host))
	}

	if port == "465" {
		conn, err := tls.Dial("tcp", addr, &tls.Config{ServerName: strings.TrimSpace(cfg.Host), MinVersion: tls.VersionTLS12})
		if err != nil {
			return err
		}
		client, err := smtp.NewClient(conn, strings.TrimSpace(cfg.Host))
		if err != nil {
			return err
		}
		defer func() { _ = client.Quit() }()
		if auth != nil {
			if err := client.Auth(auth); err != nil {
				return err
			}
		}
		if err := client.Mail(fromEnvelope); err != nil {
			return err
		}
		if err := client.Rcpt(to); err != nil {
			return err
		}
		w, err := client.Data()
		if err != nil {
			return err
		}
		if _, err := w.Write([]byte(msg)); err != nil {
			return err
		}
		return w.Close()
	}

	return smtp.SendMail(addr, auth, fromEnvelope, []string{to}, []byte(msg))
}
