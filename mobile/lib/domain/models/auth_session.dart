import 'user.dart';

/// Access + refresh token pair matching `TokenPairResponse`.
class TokenPair {
  const TokenPair({
    required this.accessToken,
    required this.refreshToken,
    required this.tokenType,
    required this.expiresIn,
  });

  final String accessToken;
  final String refreshToken;
  final String tokenType;
  final int expiresIn;

  factory TokenPair.fromJson(Map<String, dynamic> json) {
    return TokenPair(
      accessToken: (json['access_token'] ?? '').toString(),
      refreshToken: (json['refresh_token'] ?? '').toString(),
      tokenType: (json['token_type'] ?? 'bearer').toString(),
      expiresIn: (json['expires_in'] as num?)?.toInt() ?? 900,
    );
  }

  Map<String, dynamic> toJson() => {
    'access_token': accessToken,
    'refresh_token': refreshToken,
    'token_type': tokenType,
    'expires_in': expiresIn,
  };
}

/// Login/register response matching `AuthResponse`.
class AuthResult {
  const AuthResult({required this.user, required this.tokens});

  final User user;
  final TokenPair tokens;

  factory AuthResult.fromJson(Map<String, dynamic> json) {
    return AuthResult(
      user: User.fromJson(json['user'] as Map<String, dynamic>),
      tokens: TokenPair.fromJson(json['tokens'] as Map<String, dynamic>),
    );
  }
}

/// Active refresh-token session metadata matching `SessionResponse`.
class UserSession {
  const UserSession({
    required this.id,
    required this.createdAt,
    required this.expiresAt,
    this.userAgent,
    this.ipAddress,
  });

  final String id;
  final DateTime createdAt;
  final DateTime expiresAt;
  final String? userAgent;
  final String? ipAddress;

  factory UserSession.fromJson(Map<String, dynamic> json) {
    return UserSession(
      id: (json['id'] ?? '').toString(),
      createdAt:
          DateTime.tryParse((json['created_at'] ?? '').toString()) ??
          DateTime.now(),
      expiresAt:
          DateTime.tryParse((json['expires_at'] ?? '').toString()) ??
          DateTime.now(),
      userAgent: json['user_agent']?.toString(),
      ipAddress: json['ip_address']?.toString(),
    );
  }
}
