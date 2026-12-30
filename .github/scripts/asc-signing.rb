# Temporary iOS signing for CI, using only the App Store Connect API key.
#
#   ruby asc-signing.rb setup     # new private key + Apple Distribution certificate + App Store profile
#   ruby asc-signing.rb cleanup   # deletes the profile and revokes the certificate made by `setup`
#
# `setup` writes into $SIGNING_DIR:
#   dist.key.pem         private key (never leaves the runner)
#   dist.cer             certificate (DER)
#   appstore.mobileprovision
# and appends cert_id / profile_id / profile_name / profile_uuid to $GITHUB_OUTPUT. The cert id
# is written as soon as Apple creates it, so the cleanup step can revoke it even if a later step
# fails.
#
# Revoking an Apple Distribution certificate does not affect builds already uploaded to
# TestFlight or the App Store. The API key needs the Admin role (or App Manager with access to
# Certificates, Identifiers & Profiles).
#
# Env: ASC_KEY_ID, ASC_ISSUER_ID, ASC_KEY_PATH (.p8), BUNDLE_ID, SIGNING_DIR, GITHUB_OUTPUT,
#      CERT_ID / PROFILE_ID (cleanup), PROFILE_NAME_PREFIX (optional).

require 'json'
require 'net/http'
require 'openssl'
require 'uri'
require 'fileutils'

API = ENV.fetch('ASC_API_BASE', 'https://api.appstoreconnect.apple.com') # override only for tests

def b64url(bytes)
  [bytes].pack('m0').tr('+/', '-_').delete('=')
end

def b64decode(text)
  text.unpack1('m')
end

# ES256 JWT for the App Store Connect API (valid 15 minutes).
def token
  key = OpenSSL::PKey::EC.new(File.read(ENV.fetch('ASC_KEY_PATH')))
  now = Time.now.to_i
  header = { alg: 'ES256', kid: ENV.fetch('ASC_KEY_ID'), typ: 'JWT' }
  payload = { iss: ENV.fetch('ASC_ISSUER_ID'), iat: now, exp: now + 900, aud: 'appstoreconnect-v1' }
  input = "#{b64url(header.to_json)}.#{b64url(payload.to_json)}"
  der = key.sign(OpenSSL::Digest.new('SHA256'), input)
  # JWT wants the raw r||s signature, OpenSSL gives DER.
  r, s = OpenSSL::ASN1.decode(der).value.map { |v| v.value.to_s(2).rjust(32, "\x00".b) }
  "#{input}.#{b64url(r + s)}"
end

def request(method, path, body = nil)
  uri = URI("#{API}#{path}")
  req = Net::HTTP.const_get(method.capitalize).new(uri)
  req['Authorization'] = "Bearer #{token}"
  req['Content-Type'] = 'application/json'
  req.body = body.to_json if body
  res = Net::HTTP.start(uri.host, uri.port, use_ssl: uri.scheme == 'https', read_timeout: 60) { |http| http.request(req) }
  return nil if res.code == '204'
  data = res.body.to_s.empty? ? {} : JSON.parse(res.body)
  unless res.code.start_with?('2')
    details = (data['errors'] || []).map { |e| [e['title'], e['detail']].compact.join(': ') }.join('; ')
    raise "App Store Connect API #{method.upcase} #{path} failed (HTTP #{res.code}): #{details.empty? ? res.body : details}"
  end
  data
end

def output(name, value)
  File.open(ENV.fetch('GITHUB_OUTPUT'), 'a') { |f| f.puts("#{name}=#{value}") }
end

def error(message)
  puts "::error::#{message}"
  exit 1
end

def setup
  dir = ENV.fetch('SIGNING_DIR')
  FileUtils.mkdir_p(dir)
  bundle_id = ENV.fetch('BUNDLE_ID')

  # The app's identifier in the developer account.
  ids = request(:get, "/v1/bundleIds?filter%5Bidentifier%5D=#{URI.encode_www_form_component(bundle_id)}&limit=200")
  app = ids['data'].find { |d| d.dig('attributes', 'identifier') == bundle_id && d.dig('attributes', 'platform') != 'MAC_OS' }
  error("No App ID '#{bundle_id}' in this developer account") unless app

  # New private key + certificate signing request, made on this runner.
  key = OpenSSL::PKey::RSA.new(2048)
  csr = OpenSSL::X509::Request.new
  csr.version = 0
  csr.subject = OpenSSL::X509::Name.parse('/CN=CourtMatch CI/O=CourtMatch/C=US')
  csr.public_key = key.public_key
  csr.sign(key, OpenSSL::Digest.new('SHA256'))
  File.write(File.join(dir, 'dist.key.pem'), key.to_pem, perm: 0o600)

  begin
    cert = request(:post, '/v1/certificates', {
      data: { type: 'certificates', attributes: { certificateType: 'DISTRIBUTION', csrContent: csr.to_pem } }
    })['data']
  rescue RuntimeError => e
    hint = e.message =~ /maximum|already have|limit/i ?
      ' Apple limits how many distribution certificates an account can have; revoke an unused one at developer.apple.com → Certificates.' : ''
    error("#{e.message}#{hint}")
  end
  output('cert_id', cert['id'])
  File.binwrite(File.join(dir, 'dist.cer'), b64decode(cert.dig('attributes', 'certificateContent')))
  puts "Created temporary distribution certificate #{cert['id']} (#{cert.dig('attributes', 'name')})"

  name = "#{ENV.fetch('PROFILE_NAME_PREFIX', 'CourtMatch CI')} #{ENV.fetch('GITHUB_RUN_ID', Time.now.to_i)}-#{ENV.fetch('GITHUB_RUN_ATTEMPT', '1')}"
  profile = request(:post, '/v1/profiles', {
    data: {
      type: 'profiles',
      attributes: { name: name, profileType: 'IOS_APP_STORE' },
      relationships: {
        bundleId: { data: { type: 'bundleIds', id: app['id'] } },
        certificates: { data: [{ type: 'certificates', id: cert['id'] }] }
      }
    }
  })['data']
  output('profile_id', profile['id'])
  output('profile_name', profile.dig('attributes', 'name'))
  output('profile_uuid', profile.dig('attributes', 'uuid'))
  File.binwrite(File.join(dir, 'appstore.mobileprovision'), b64decode(profile.dig('attributes', 'profileContent')))
  puts "Created temporary App Store profile '#{profile.dig('attributes', 'name')}' (#{profile.dig('attributes', 'uuid')})"
end

def cleanup
  failed = false
  { 'PROFILE_ID' => '/v1/profiles', 'CERT_ID' => '/v1/certificates' }.each do |var, path|
    id = ENV[var].to_s
    next if id.empty?
    begin
      request(:delete, "#{path}/#{id}")
      puts "Deleted #{path.split('/').last.chomp('s')} #{id}"
    rescue StandardError => e
      failed = true
      puts "::warning::Could not delete #{path}/#{id}: #{e.message}. Remove it at developer.apple.com."
    end
  end
  exit(failed ? 1 : 0)
end

case ARGV[0]
when 'setup' then setup
when 'cleanup' then cleanup
else abort 'usage: ruby asc-signing.rb setup|cleanup'
end
