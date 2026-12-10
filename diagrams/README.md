# Diagramas do MeuRolê

Desenhados a partir do código e do schema atuais. As fontes são os arquivos `.mmd`; as imagens são geradas com o [Mermaid CLI](https://github.com/mermaid-js/mermaid-cli):

```bash
npx @mermaid-js/mermaid-cli -b white -i diagrams/<nome>.mmd -o diagrams/<nome>.svg
```

## Arquitetura

![Arquitetura do MeuRolê](./architecture.svg)

## Casos de uso

![Casos de uso](./use-cases.svg)

## Modelo de dados (DER)

Os DERs ficam em [`der/`](./der). As tabelas estão no schema `app` do Postgres, e cada tabela e coluna tem uma descrição em português no próprio banco.

Empresas, equipe e catálogo:

![DER de empresas e catálogo](./der/organizations-catalog.svg)

Venda, pagamentos, ingressos e reembolsos (as entidades do catálogo aparecem só com a chave):

![DER de venda e reembolsos](./der/sales-refunds.svg)

## Sequência: compra, pagamento e emissão

![Sequência da compra](./sequence-purchase.svg)

## Sequência: reembolso

![Sequência do reembolso](./sequence-refund.svg)

## Máquinas de estado

| Pedido                                  | Pagamento                                    | Reembolso                                   |
| --------------------------------------- | -------------------------------------------- | ------------------------------------------- |
| ![Estados do pedido](./state-order.svg) | ![Estados do pagamento](./state-payment.svg) | ![Estados do reembolso](./state-refund.svg) |
