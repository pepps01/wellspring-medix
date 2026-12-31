import 'dart:convert';

import 'package:http/http.dart' as http;

import '../config.dart';
import '../models.dart';

/// Talks to the Wellspring-Medix API. Holds the signed-in token once the customer has signed in.
class Api {
  Api({this.token});

  String? token;

  Map<String, String> get _headers => {
        'accept': 'application/json',
        'content-type': 'application/json',
        if (token != null) 'authorization': 'Bearer $token',
      };

  Future<dynamic> _send(String method, String path, [Object? body]) async {
    final http.Response res;
    try {
      final req = http.Request(method, Uri.parse('$apiBase$path'))..headers.addAll(_headers);
      if (body != null) req.body = jsonEncode(body);
      final streamed = await req.send().timeout(const Duration(seconds: 90));
      res = await http.Response.fromStream(streamed);
    } catch (_) {
      throw ApiException("We can't reach the pharmacy right now. Check your connection and try again.");
    }

    dynamic data;
    if (res.body.isNotEmpty) {
      try {
        data = jsonDecode(res.body);
      } catch (_) {
        data = null;
      }
    }
    if (res.statusCode >= 400) throw ApiException(_messageFor(res.statusCode, data));
    return data;
  }

  /// Validation errors carry a per-field message, which is more useful than the summary.
  String _messageFor(int status, dynamic data) {
    if (status >= 500) return 'Something went wrong on our side. Please try again.';
    final err = data is Map ? data['error'] : null;
    if (err is Map) {
      final details = err['details'];
      if (details is List && details.isNotEmpty && details.first is Map) {
        final first = (details.first as Map)['message'];
        if (first is String) return first;
      }
      if (err['message'] is String) return err['message'] as String;
    }
    return 'Something went wrong. Please try again.';
  }

  Future<Map<String, dynamic>> _get(String path) async => (await _send('GET', path)) as Map<String, dynamic>;
  Future<Map<String, dynamic>> _post(String path, [Object? body]) async =>
      (await _send('POST', path, body ?? <String, dynamic>{})) as Map<String, dynamic>;

  // ── Sign-in (one-time code, the same as the website) ──────────────────────

  Future<void> requestCode(String contact) async {
    final value = contact.trim();
    await _post('/auth/otp/request', value.contains('@') ? {'email': value} : {'phone': value});
  }

  /// Exchanges the code for a session. Returns the token and the user's first name.
  Future<({String token, String? firstName})> verifyCode(String contact, String code) async {
    final value = contact.trim();
    final body = {
      ...(value.contains('@') ? {'email': value} : {'phone': value}),
      'code': code.replaceAll(RegExp(r'\s'), ''),
    };
    final data = await _post('/auth/otp/verify', body);
    final token = data['token'] as String;
    this.token = token;
    final user = data['user'] as Map<String, dynamic>?;
    return (token: token, firstName: user?['firstName'] as String?);
  }

  Future<void> signOut() async {
    if (token == null) return;
    try {
      await _send('DELETE', '/auth/session');
    } catch (_) {
      // Signing out locally still works if the session already expired.
    }
    token = null;
  }

  // ── Shop ──────────────────────────────────────────────────────────────────

  Future<List<Category>> categories() async {
    final data = await _get('/catalog/categories');
    return (data['categories'] as List).map((e) => Category.fromJson(e as Map<String, dynamic>)).toList();
  }

  Future<({List<Product> products, PageInfo pagination})> products({String? category, int page = 1, int pageSize = 12}) async {
    final qs = Uri(queryParameters: {
      'page': '$page',
      'pageSize': '$pageSize',
      'category': ?category,
    }).query;
    final data = await _get('/catalog/products?$qs');
    return (
      products: (data['products'] as List).map((e) => Product.fromJson(e as Map<String, dynamic>)).toList(),
      pagination: PageInfo.fromJson(data['pagination'] as Map<String, dynamic>),
    );
  }

  /// Every active product, for the cart (which can hold items from any page).
  Future<List<Product>> allProducts() async {
    final first = await products(page: 1, pageSize: 60);
    final out = [...first.products];
    for (var p = 2; p <= first.pagination.pageCount; p++) {
      out.addAll((await products(page: p, pageSize: 60)).products);
    }
    return out;
  }

  Future<List<String>> paymentMethods() async {
    final data = await _get('/config');
    return ((data['paymentMethods'] as List?) ?? const []).cast<String>();
  }

  // ── Orders ────────────────────────────────────────────────────────────────

  Future<Order> placeOrder(Map<String, dynamic> body) async {
    final data = await _post('/orders', body);
    return Order.fromJson(data['order'] as Map<String, dynamic>);
  }

  /// Starts a Paystack payment and returns the page to open in the browser.
  Future<String> startPayment(String orderId, {String? email}) async {
    final body = <String, dynamic>{};
    if (email != null && email.isNotEmpty) body['email'] = email;
    final data = await _post('/orders/$orderId/pay', body);
    return data['authorizationUrl'] as String;
  }

  /// Asks the API to confirm a payment with Paystack, then returns the order.
  Future<Order> verifyPayment(String orderId) async {
    final data = await _post('/orders/$orderId/verify-payment');
    return Order.fromJson(data['order'] as Map<String, dynamic>);
  }

  Future<List<Order>> myOrders() async {
    final data = await _get('/orders');
    return (data['orders'] as List).map((e) => Order.fromJson(e as Map<String, dynamic>)).toList();
  }

  Future<Order> order(String id) async {
    final data = await _get('/orders/$id');
    return Order.fromJson(data['order'] as Map<String, dynamic>);
  }
}
