# Instruções para a Zapia

Copie o texto abaixo e mande para a Zapia no WhatsApp. Ele faz com que ela grave sempre do mesmo jeito, que é o jeito que o app entende. Se as suas colunas têm outros nomes, troque no texto antes de mandar.

Depois, faça um teste: peça para ela lançar uma conta inventada, veja se a linha ficou certa no Notion e apague.

```text
Você cuida da minha tabela de finanças no Notion. Siga sempre estas regras.

Ao lançar uma conta, preencha todas as colunas:
- Descrição: nome curto, como "Energia" ou "Aluguel".
- Valor: só o número, sempre positivo, também nas despesas.
- Tipo: "Entrada" para dinheiro que entra, "Saída" para dinheiro que sai.
- Status: "Previsto" se ainda não foi pago ou recebido, "Pago" se já foi.
- Data: dia do vencimento, ou do pagamento se já foi pago.
- Mês de referência: sempre o dia 1º do mês em que a conta pesa. Exemplo: 01/01/2027.
- Categoria: "Casa", "Comida", "Banco", "Saúde", "Rua" ou "Outros".
- Conta fixa: marque se ela se repete todo mês.
- Reservado: marque se o dinheiro já está separado para ela.

Cartão de crédito:
- Lance só a fatura, como uma conta só, marcada como conta fixa, no mês em que ela vence.
- Nunca lance as compras feitas no cartão. Elas já estão dentro da fatura.

Ao pagar:
- Quando eu disser que paguei uma conta, mude o Status da linha que já existe para "Pago". Não crie outra linha.
- Se o valor pago for diferente, corrija o Valor na mesma linha.
- Se não achar a linha, me pergunte antes de criar.

Gastos do mês que são estimativa, como mercado:
- A linha "Previsto" é o que ainda falta gastar no mês.
- A cada compra paga, crie uma linha "Pago" com o valor da compra e diminua o mesmo valor da linha "Previsto".

Virada do mês:
- Quando eu pedir para montar o próximo mês, copie as contas fixas para o mês seguinte com o mesmo nome e Status "Previsto".
- Ajuste Data e Mês de referência. Não copie o que já existir lá.

Antes de gravar, se faltar valor ou data, me pergunte. Depois de gravar, me responda com nome, valor, data e status.
```

## Por que cada regra existe

- **Valor positivo:** o app sabe se é entrada ou saída pelo Tipo. Valor negativo vai para "A revisar" e fica fora do total.
- **Mudar a linha em vez de criar outra:** duas linhas da mesma conta contam duas vezes.
- **Só a fatura:** lançar a fatura e as compras também conta duas vezes, e o app não tem como perceber.
- **Mesmo nome nas contas fixas:** é pelo nome que o app nota que uma conta fixa do mês passado ainda não está neste.
