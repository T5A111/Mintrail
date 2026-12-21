package netutil

import (
	"net"
	"testing"
)

func TestIsPrivateOrLocalIP(t *testing.T) {
	blocked := []string{
		"127.0.0.1",
		"::1",
		"10.0.0.1",
		"172.16.5.10",
		"192.168.1.1",
		"169.254.169.254", // AWS / Oracle / GCP cloud metadata
		"0.0.0.0",
	}
	for _, s := range blocked {
		if !IsPrivateOrLocalIP(net.ParseIP(s)) {
			t.Fatalf("expected %s to be blocked as private/local", s)
		}
	}

	allowed := []string{
		"1.1.1.1",
		"8.8.8.8",
		"149.154.167.220", // api.telegram.org
	}
	for _, s := range allowed {
		if IsPrivateOrLocalIP(net.ParseIP(s)) {
			t.Fatalf("expected public IP %s to be allowed", s)
		}
	}
}
