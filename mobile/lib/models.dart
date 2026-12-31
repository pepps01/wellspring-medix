/// Thrown for anything the customer should read: a refused order, bad input, or no connection.
class ApiException implements Exception {
  ApiException(this.message);
  final String message;
  @override
  String toString() => message;
}

/// Kobo to naira text, e.g. 280000 → ₦2,800.
String naira(int kobo) {
  final digits = (kobo ~/ 100).toString();
  final buf = StringBuffer();
  for (var i = 0; i < digits.length; i++) {
    if (i > 0 && (digits.length - i) % 3 == 0) buf.write(',');
    buf.write(digits[i]);
  }
  return '₦$buf';
}

class Category {
  Category({required this.slug, required this.name, required this.blurb});
  factory Category.fromJson(Map<String, dynamic> j) =>
      Category(slug: j['slug'] as String, name: j['name'] as String, blurb: j['blurb'] as String? ?? '');
  final String slug;
  final String name;
  final String blurb;
}

class Product {
  Product({
    required this.id,
    required this.sku,
    required this.name,
    required this.category,
    required this.priceKobo,
    required this.detail,
    required this.pharmacistCheck,
    required this.inStock,
    required this.imageIds,
  });

  factory Product.fromJson(Map<String, dynamic> j) => Product(
        id: j['id'] as String,
        sku: j['sku'] as String,
        name: j['name'] as String,
        category: j['category'] as String,
        priceKobo: j['priceKobo'] as int,
        detail: j['detail'] as String? ?? '',
        pharmacistCheck: j['pharmacistCheck'] as bool? ?? false,
        inStock: j['inStock'] as bool? ?? false,
        imageIds: ((j['imageIds'] as List?) ?? const []).cast<String>(),
      );

  final String id;
  final String sku;
  final String name;
  final String category;
  final int priceKobo;
  final String detail;
  final bool pharmacistCheck;
  final bool inStock;
  final List<String> imageIds;
}

class PageInfo {
  PageInfo({required this.page, required this.pageCount, required this.total});
  factory PageInfo.fromJson(Map<String, dynamic> j) =>
      PageInfo(page: j['page'] as int, pageCount: j['pageCount'] as int, total: j['total'] as int);
  final int page;
  final int pageCount;
  final int total;
}

class OrderItem {
  OrderItem({required this.sku, required this.name, required this.priceKobo, required this.quantity});
  factory OrderItem.fromJson(Map<String, dynamic> j) => OrderItem(
        sku: j['sku'] as String,
        name: j['name'] as String,
        priceKobo: j['priceKobo'] as int,
        quantity: j['quantity'] as int,
      );
  final String sku;
  final String name;
  final int priceKobo;
  final int quantity;
}

class Order {
  Order({
    required this.id,
    required this.reference,
    required this.status,
    required this.fulfilment,
    required this.paymentMethod,
    required this.paymentStatus,
    required this.contactName,
    required this.contactPhone,
    required this.deliveryAddress,
    required this.notes,
    required this.totalKobo,
    required this.createdAt,
    required this.items,
  });

  factory Order.fromJson(Map<String, dynamic> j) => Order(
        id: j['id'] as String,
        reference: j['reference'] as String,
        status: j['status'] as String,
        fulfilment: j['fulfilment'] as String,
        paymentMethod: j['paymentMethod'] as String,
        paymentStatus: j['paymentStatus'] as String,
        contactName: j['contactName'] as String,
        contactPhone: j['contactPhone'] as String,
        deliveryAddress: j['deliveryAddress'] as String?,
        notes: j['notes'] as String?,
        totalKobo: j['totalKobo'] as int,
        createdAt: DateTime.parse(j['createdAt'] as String).toLocal(),
        items: ((j['items'] as List?) ?? const [])
            .map((e) => OrderItem.fromJson(e as Map<String, dynamic>))
            .toList(),
      );

  final String id;
  final String reference;
  final String status;
  final String fulfilment;
  final String paymentMethod;
  final String paymentStatus;
  final String contactName;
  final String contactPhone;
  final String? deliveryAddress;
  final String? notes;
  final int totalKobo;
  final DateTime createdAt;
  final List<OrderItem> items;

  bool get isPaid => paymentStatus == 'paid';
  bool get canPayOnline => paymentMethod == 'paystack' && !isPaid && status == 'placed';

  String get statusLabel => switch (status) {
        'placed' => 'Order received',
        'preparing' => 'Being prepared',
        'ready' => 'Ready for pickup or dispatch',
        'completed' => 'Completed',
        'cancelled' => 'Cancelled',
        _ => status,
      };
}
