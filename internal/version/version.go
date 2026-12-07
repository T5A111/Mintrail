package version

// Version is the semantic version of this Mintrail binary.
// Override at build time via:
//   go build -ldflags="-X github.com/mintrail/mintrail/internal/version.Version=v1.0.1"
var Version = "v1.0.0"
