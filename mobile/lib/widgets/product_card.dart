import 'package:flutter/material.dart';

import '../config.dart';
import '../models.dart';
import '../state/app_state.dart';

class ProductCard extends StatelessWidget {
  const ProductCard({super.key, required this.product});

  final Product product;

  @override
  Widget build(BuildContext context) {
    final theme = Theme.of(context);
    return Card(
      clipBehavior: Clip.antiAlias,
      child: Column(
        crossAxisAlignment: CrossAxisAlignment.stretch,
        children: [
          Expanded(child: _Photo(product: product)),
          Padding(
            padding: const EdgeInsets.fromLTRB(12, 10, 12, 4),
            child: Column(
              crossAxisAlignment: CrossAxisAlignment.start,
              children: [
                Text(product.name, maxLines: 2, overflow: TextOverflow.ellipsis, style: theme.textTheme.titleSmall),
                const SizedBox(height: 2),
                Text(naira(product.priceKobo), style: theme.textTheme.titleMedium?.copyWith(fontWeight: FontWeight.w700)),
                if (product.pharmacistCheck)
                  Text('Pharmacist check', style: theme.textTheme.labelSmall?.copyWith(color: theme.colorScheme.primary)),
              ],
            ),
          ),
          Padding(
            padding: const EdgeInsets.fromLTRB(12, 0, 12, 12),
            child: ListenableBuilder(
              listenable: appState,
              builder: (context, _) => _AddControls(product: product),
            ),
          ),
        ],
      ),
    );
  }
}

class _Photo extends StatelessWidget {
  const _Photo({required this.product});
  final Product product;

  @override
  Widget build(BuildContext context) {
    final placeholder = Container(
      color: Theme.of(context).colorScheme.surfaceContainerHighest,
      alignment: Alignment.center,
      child: Text(
        product.name.characters.first,
        style: Theme.of(context).textTheme.headlineMedium?.copyWith(color: Colors.black38),
      ),
    );
    if (product.imageIds.isEmpty) return placeholder;
    return Image.network(
      productImageUrl(product.imageIds.first),
      fit: BoxFit.cover,
      loadingBuilder: (context, child, progress) => progress == null ? child : placeholder,
      errorBuilder: (context, error, stack) => placeholder,
    );
  }
}

class _AddControls extends StatelessWidget {
  const _AddControls({required this.product});
  final Product product;

  @override
  Widget build(BuildContext context) {
    if (!product.inStock) {
      return const Align(alignment: Alignment.centerLeft, child: Text('Out of stock'));
    }
    final qty = appState.quantityOf(product.sku);
    if (qty == 0) {
      return Align(
        alignment: Alignment.centerLeft,
        child: FilledButton.icon(
          onPressed: () => appState.add(product),
          icon: const Icon(Icons.add, size: 18),
          label: const Text('Add'),
        ),
      );
    }
    return Row(
      mainAxisAlignment: MainAxisAlignment.spaceBetween,
      children: [
        IconButton.filledTonal(
          tooltip: 'Remove one',
          onPressed: () => appState.remove(product),
          icon: const Icon(Icons.remove),
        ),
        Text('$qty', style: Theme.of(context).textTheme.titleMedium),
        IconButton.filledTonal(
          tooltip: 'Add one more',
          onPressed: qty >= AppState.maxPerItem ? null : () => appState.add(product),
          icon: const Icon(Icons.add),
        ),
      ],
    );
  }
}
