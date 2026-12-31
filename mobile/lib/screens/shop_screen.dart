import 'package:flutter/material.dart';

import '../api/api.dart';
import '../models.dart';
import '../state/app_state.dart';
import '../widgets/product_card.dart';

const _pageSize = 12;

class ShopScreen extends StatefulWidget {
  const ShopScreen({super.key});

  @override
  State<ShopScreen> createState() => _ShopScreenState();
}

class _ShopScreenState extends State<ShopScreen> {
  final Api _api = appState.api;
  late final Future<List<Category>> _categories = _api.categories();
  String? _category;
  int _page = 1;
  late Future<({List<Product> products, PageInfo pagination})> _products = _fetch();

  Future<({List<Product> products, PageInfo pagination})> _fetch() =>
      _api.products(category: _category, page: _page, pageSize: _pageSize);

  void _go({String? category, int page = 1}) {
    setState(() {
      _category = category;
      _page = page;
      _products = _fetch();
    });
  }

  Future<void> _refresh() async {
    setState(() => _products = _fetch());
    await _products;
  }

  @override
  Widget build(BuildContext context) {
    return Scaffold(
      appBar: AppBar(title: const Text('Wellspring-Medix Pharmacy')),
      body: Column(
        children: [
          FutureBuilder<List<Category>>(
            future: _categories,
            builder: (context, snap) {
              final cats = snap.data ?? const <Category>[];
              return SizedBox(
                height: 56,
                child: ListView(
                  scrollDirection: Axis.horizontal,
                  padding: const EdgeInsets.symmetric(horizontal: 12, vertical: 8),
                  children: [
                    Padding(
                      padding: const EdgeInsets.only(right: 8),
                      child: ChoiceChip(
                        label: const Text('All'),
                        selected: _category == null,
                        onSelected: (_) => _go(),
                      ),
                    ),
                    for (final c in cats)
                      Padding(
                        padding: const EdgeInsets.only(right: 8),
                        child: ChoiceChip(
                          label: Text(c.name),
                          selected: _category == c.slug,
                          onSelected: (_) => _go(category: c.slug),
                        ),
                      ),
                  ],
                ),
              );
            },
          ),
          Expanded(
            child: RefreshIndicator(
              onRefresh: _refresh,
              child: FutureBuilder<({List<Product> products, PageInfo pagination})>(
                future: _products,
                builder: (context, snap) {
                  if (snap.connectionState != ConnectionState.done) {
                    return const Center(child: CircularProgressIndicator());
                  }
                  if (snap.hasError) {
                    return _Problem(message: snap.error.toString(), onRetry: _refresh);
                  }
                  final data = snap.data!;
                  if (data.products.isEmpty) {
                    return const _Empty(text: 'Nothing here right now. Check back soon, or ask a pharmacist.');
                  }
                  return Column(
                    children: [
                      Expanded(
                        child: GridView.builder(
                          physics: const AlwaysScrollableScrollPhysics(),
                          padding: const EdgeInsets.all(12),
                          gridDelegate: const SliverGridDelegateWithMaxCrossAxisExtent(
                            maxCrossAxisExtent: 220,
                            mainAxisSpacing: 12,
                            crossAxisSpacing: 12,
                            childAspectRatio: 0.72,
                          ),
                          itemCount: data.products.length,
                          itemBuilder: (context, i) => ProductCard(product: data.products[i]),
                        ),
                      ),
                      _Pager(info: data.pagination, onPage: (p) => _go(category: _category, page: p)),
                    ],
                  );
                },
              ),
            ),
          ),
        ],
      ),
    );
  }
}

class _Pager extends StatelessWidget {
  const _Pager({required this.info, required this.onPage});
  final PageInfo info;
  final ValueChanged<int> onPage;

  @override
  Widget build(BuildContext context) {
    if (info.pageCount <= 1) return const SizedBox.shrink();
    return SafeArea(
      top: false,
      child: Padding(
        padding: const EdgeInsets.symmetric(horizontal: 12, vertical: 4),
        child: Row(
          mainAxisAlignment: MainAxisAlignment.spaceBetween,
          children: [
            TextButton.icon(
              onPressed: info.page > 1 ? () => onPage(info.page - 1) : null,
              icon: const Icon(Icons.chevron_left),
              label: const Text('Previous'),
            ),
            Text('Page ${info.page} of ${info.pageCount}'),
            TextButton.icon(
              onPressed: info.page < info.pageCount ? () => onPage(info.page + 1) : null,
              icon: const Icon(Icons.chevron_right),
              label: const Text('Next'),
              iconAlignment: IconAlignment.end,
            ),
          ],
        ),
      ),
    );
  }
}

class _Empty extends StatelessWidget {
  const _Empty({required this.text});
  final String text;

  @override
  Widget build(BuildContext context) => ListView(
        children: [
          Padding(padding: const EdgeInsets.all(32), child: Center(child: Text(text, textAlign: TextAlign.center))),
        ],
      );
}

class _Problem extends StatelessWidget {
  const _Problem({required this.message, required this.onRetry});
  final String message;
  final Future<void> Function() onRetry;

  @override
  Widget build(BuildContext context) => ListView(
        children: [
          Padding(
            padding: const EdgeInsets.all(32),
            child: Column(
              children: [
                Text(message, textAlign: TextAlign.center),
                const SizedBox(height: 12),
                FilledButton(onPressed: onRetry, child: const Text('Try again')),
              ],
            ),
          ),
        ],
      );
}
