import 'package:flutter/foundation.dart';
import 'package:shared_preferences/shared_preferences.dart';

import '../api/api.dart';
import '../models.dart';

class CartItem {
  CartItem(this.product, this.quantity);
  final Product product;
  int quantity;
  int get totalKobo => product.priceKobo * quantity;
}

/// Shared state: the API session (kept on the phone) and the cart.
class AppState extends ChangeNotifier {
  AppState() : api = Api();

  final Api api;
  final Map<String, CartItem> _cart = {};
  String? firstName;

  static const _tokenKey = 'wm_session_token';
  static const _nameKey = 'wm_first_name';
  static const maxPerItem = 20;

  bool get signedIn => api.token != null;
  Iterable<CartItem> get cartItems => _cart.values;
  int get cartCount => _cart.values.fold(0, (sum, i) => sum + i.quantity);
  int get subtotalKobo => _cart.values.fold(0, (sum, i) => sum + i.totalKobo);
  bool get cartEmpty => _cart.isEmpty;

  int quantityOf(String sku) => _cart[sku]?.quantity ?? 0;

  /// Loads a saved session so the customer stays signed in between launches.
  Future<void> restore() async {
    try {
      final prefs = await SharedPreferences.getInstance();
      api.token = prefs.getString(_tokenKey);
      firstName = prefs.getString(_nameKey);
    } catch (_) {
      // Storage unavailable: the customer just signs in again.
    }
  }

  Future<void> rememberSession(String token, String? name) async {
    api.token = token;
    firstName = name;
    try {
      final prefs = await SharedPreferences.getInstance();
      await prefs.setString(_tokenKey, token);
      if (name != null) await prefs.setString(_nameKey, name);
    } catch (_) {}
    notifyListeners();
  }

  Future<void> forgetSession() async {
    await api.signOut();
    firstName = null;
    try {
      final prefs = await SharedPreferences.getInstance();
      await prefs.remove(_tokenKey);
      await prefs.remove(_nameKey);
    } catch (_) {}
    notifyListeners();
  }

  void add(Product product) {
    final current = _cart[product.sku];
    final next = (current?.quantity ?? 0) + 1;
    if (next > maxPerItem) return;
    if (current == null) {
      _cart[product.sku] = CartItem(product, 1);
    } else {
      current.quantity = next;
    }
    notifyListeners();
  }

  void remove(Product product) {
    final current = _cart[product.sku];
    if (current == null) return;
    if (current.quantity <= 1) {
      _cart.remove(product.sku);
    } else {
      current.quantity -= 1;
    }
    notifyListeners();
  }

  void clearCart() {
    _cart.clear();
    notifyListeners();
  }
}

/// The one app-wide state object. Screens listen to it.
final appState = AppState();
