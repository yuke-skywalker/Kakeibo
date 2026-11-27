using System.Net;
using System.Net.Http.Headers;
using System.Net.Http.Json;
using FluentAssertions;
using Xunit;

namespace Kakeibo.Tests.Integration;

public class AuthIntegrationTests : IClassFixture<KakeiboWebApplicationFactory>
{
    private readonly HttpClient _client;

    public AuthIntegrationTests(KakeiboWebApplicationFactory factory)
    {
        _client = factory.CreateClient();
    }

    [Fact]
    public async Task Register_login_and_me_round_trip()
    {
        var register = await _client.PostAsJsonAsync("/api/auth/register", new
        {
            email = "alice@example.com",
            password = "password123",
            firstName = "Alice",
            lastName = "Example",
        });
        register.StatusCode.Should().Be(HttpStatusCode.OK);

        var authed = await register.Content.ReadFromJsonAsync<AuthResponse>();
        authed!.AccessToken.Should().NotBeNullOrWhiteSpace();

        _client.DefaultRequestHeaders.Authorization = new AuthenticationHeaderValue("Bearer", authed.AccessToken);
        var me = await _client.GetAsync("/api/auth/me");
        me.StatusCode.Should().Be(HttpStatusCode.OK);
        var profile = await me.Content.ReadFromJsonAsync<Me>();
        profile!.Email.Should().Be("alice@example.com");
        profile.DisplayName.Should().Be("Alice Example");
    }

    [Fact]
    public async Task Login_fails_with_wrong_password()
    {
        var register = await _client.PostAsJsonAsync("/api/auth/register", new
        {
            email = "bob@example.com",
            password = "password123",
            firstName = "Bob",
            lastName = "Example",
        });
        register.EnsureSuccessStatusCode();

        var login = await _client.PostAsJsonAsync("/api/auth/login", new
        {
            email = "bob@example.com",
            password = "wrong-password",
        });
        login.StatusCode.Should().Be(HttpStatusCode.Unauthorized);
    }

    [Fact]
    public async Task Protected_endpoint_rejects_requests_without_token()
    {
        var res = await _client.GetAsync("/api/expenses");
        res.StatusCode.Should().Be(HttpStatusCode.Unauthorized);
    }

    [Fact]
    public async Task Duplicate_email_registration_is_rejected()
    {
        var first = await _client.PostAsJsonAsync("/api/auth/register", new
        {
            email = "dup@example.com", password = "password123",
            firstName = "Dup", lastName = "User",
        });
        first.EnsureSuccessStatusCode();

        var second = await _client.PostAsJsonAsync("/api/auth/register", new
        {
            email = "dup@example.com", password = "another-pass",
            firstName = "Dup", lastName = "User",
        });
        second.StatusCode.Should().Be(HttpStatusCode.BadRequest);
    }

    private record AuthResponse(string AccessToken, DateTime ExpiresAt);
    private record Me(string Email, string DisplayName, string? FirstName, string? LastName);
}
