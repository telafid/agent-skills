window.PHASE = {
  "id": "inferencia-llm/fase-1",
  "language": "pt-BR",
  "study": "Otimização de inferência de LLMs",
  "title": "Fase 1 de 8: o gargalo",
  "constants": {
    "P": {"value": 8030261248, "name": "pesos do Llama 3 8B", "source": "config.json, NousResearch/Meta-Llama-3-8B"},
    "bpp": {"value": 2, "name": "bytes por peso em BF16"},
    "cpp": {"value": 2, "name": "contas por peso, por token", "source": "kipp.ly"},
    "layers": {"value": 32, "name": "camadas do Llama 3 8B", "source": "config.json"},
    "F": {"value": 989e12, "name": "H100 SXM, velocidade de cálculo BF16 densa", "source": "nvidia.com"},
    "BW": {"value": 3.35e12, "name": "H100 SXM, banda da memória", "source": "nvidia.com"},
    "FA": {"value": 312e12, "name": "A100 SXM 80 GB, velocidade de cálculo BF16 densa", "source": "datasheet A100"},
    "BWA": {"value": 2.039e12, "name": "A100 SXM 80 GB, banda da memória", "source": "datasheet A100"},
    "measured": {"value": 150, "name": "decode medido em batch 1 na H100, ordem de grandeza", "source": "entre Koyeb (99) e Spheron (159)"},
    "meas_high": {"value": 159, "name": "Spheron, Llama 3.1 8B, H100, batch 1"},
    "meas_low": {"value": 99, "name": "Koyeb, Llama 3.1 8B, H100, batch 1"},
    "meas_a100": {"value": 86, "name": "Koyeb, Llama 3.1 8B, A100, batch 1"},
    "prompt": {"value": 2000, "name": "tokens do prompt no gancho da fase 2"}
  },
  "derived": {
    "bytes": "P*bpp",
    "ops": "cpp*P",
    "t_read": "bytes/BW",
    "t_ops": "ops/F",
    "ceiling": "1/max(t_read, t_ops)",
    "naive": "F/ops",
    "wait": "1 - t_ops/t_read",
    "ratio": "naive/measured",
    "crossover": "F/BW",
    "crossoverA": "FA/BWA"
  },
  "formats": {
    "GB": {"scale": 1e-9, "decimals": 2, "unit": "GB"},
    "TBs": {"scale": 1e-12, "decimals": 2, "unit": "TB/s"},
    "GBs": {"scale": 1e-9, "decimals": 0, "unit": "GB/s"},
    "TFLOPS": {"scale": 1e-12, "decimals": 0, "unit": "TFLOPS"},
    "ms": {"scale": 1e3, "decimals": 2, "unit": "ms"},
    "us": {"scale": 1e6, "decimals": 1, "unit": "µs"},
    "time": {"ranges": [{"to": 1e-3, "scale": 1e6, "decimals": 1, "unit": "µs"}, {"scale": 1e3, "decimals": 2, "unit": "ms"}]},
    "n": {"decimals": 0},
    "c1": {"sig": 1},
    "c2": {"sig": 2},
    "c3": {"sig": 3},
    "bn": {"scale": 1e-9, "decimals": 2, "unit": "bilhões"},
    "bn0": {"scale": 1e-9, "decimals": 0, "unit": "bilhões"},
    "pct": {"scale": 100, "decimals": 1, "unit": "%", "attached": true},
    "x0": {"decimals": 0, "unit": "×", "attached": true},
    "x1": {"decimals": 1, "unit": "×", "attached": true},
    "s2": {"decimals": 2, "unit": "s"},
    "tok": {"decimals": 0, "unit": "tokens"},
    "bpp": {"sig": 1, "unit": "bytes por peso"}
  },
  "sources": {
    "title": "Fontes e simplificações",
    "paragraphs": [
      "Os números vêm das fontes abaixo, lidas em 15/12/2026. A página calcula cada número derivado a partir delas.",
      "Os valores medidos vêm de páginas de fornecedores, em batch 1, com o Llama 3.1 8B. Use esses números só como ordem de grandeza.",
      "A página supõe que a GPU lê e calcula ao mesmo tempo, então o token leva o tempo da mais lenta das duas contas.",
      "A GPU com o dobro da velocidade de cálculo é hipotética. A curva de batch é o modelo teórico, sem KV cache, e a curva medida fica abaixo dela."
    ],
    "list": [
      {"title": "NVIDIA H100", "url": "https://www.nvidia.com/en-us/data-center/h100/", "note": "A NVIDIA publica 1.979 TFLOPS com sparsity. A página usa o valor denso, 989 TFLOPS, e a banda da memória de 3,35 TB/s."},
      {"title": "NVIDIA A100, datasheet", "url": "https://www.nvidia.com/en-us/data-center/a100/", "note": "312 TFLOPS em BF16 denso e 2.039 GB/s na versão SXM de 80 GB."},
      {"title": "Meta-Llama-3-8B, config.json", "url": "https://huggingface.co/NousResearch/Meta-Llama-3-8B/blob/main/config.json", "note": "8.030.261.248 pesos, 32 camadas."},
      {"title": "kipp.ly, Transformer Inference Arithmetic", "url": "https://kipp.ly/transformer-inference-arithmetic/", "note": "2 contas por peso por token, e o decode limitado pela banda da memória."},
      {"title": "Databricks, LLM Inference Performance Engineering", "url": "https://www.databricks.com/blog/llm-inference-performance-engineering-best-practices"},
      {"title": "Williams, Waterman e Patterson, Roofline (UCB/EECS-2008-134)", "url": "https://www2.eecs.berkeley.edu/Pubs/TechRpts/2008/EECS-2008-134.html"},
      {"title": "Spheron e Koyeb, páginas de fornecedor", "note": "Medido por fornecedores: 159 e 99 tokens/s na H100, 86 tokens/s na A100."}
    ]
  },
  "scenes": [
    {
      "id": "gancho",
      "label": "Previsão",
      "type": "prediction",
      "lock": true,
      "title": "Quantos tokens por segundo esta GPU gera?",
      "lead": "Para gerar um token, o Llama 3 8B faz 2 contas para cada um dos seus 8,03 bilhões de pesos. A H100 faz 989 trilhões de contas por segundo.",
      "blocks": [
        {
          "type": "choice",
          "boxes": [
            {"title": "Modelo: Llama 3 8B", "color": "violet", "items": [
              {"label": "Pesos", "value": "{P|bn}", "color": "blue"},
              {"label": "Contas por token", "value": "{ops|bn0}", "color": "orange"}
            ]},
            {"title": "GPU: H100", "color": "gray", "items": [
              {"label": "Velocidade de cálculo", "value": "{F|TFLOPS}", "color": "orange"}
            ]},
            {"title": "Carga", "color": "green", "dashed": true, "items": [
              {"label": "Conversas atendidas juntas", "value": "1", "color": "green"}
            ]}
          ],
          "group_label": "Tokens por segundo",
          "options": [
            {"id": "a", "label": "{naive|c1}", "unit": "tokens/s",
             "explanation": "Você dividiu 989 trilhões de contas por segundo por 16 bilhões de contas por token. A conta está certa, mas a GPU real entrega muito menos."},
            {"id": "b", "label": "{naive/10|c1}", "unit": "tokens/s",
             "explanation": "Você descontou 90% da conta do cálculo, mas a perda real é bem maior do que isso."},
            {"id": "c", "label": "{measured|n}", "unit": "tokens/s", "correct": true,
             "explanation": "Fornecedores medem entre {meas_low|n} e {meas_high|n} tokens/s numa H100. A conta do cálculo diz {naive|c1}, cerca de {ratio|c1} vezes mais, e esta fase procura onde foi esse tempo."},
            {"id": "d", "label": "{measured/10|n}", "unit": "tokens/s",
             "explanation": "Você supôs uma GPU {naive/(measured/10)|c1} vezes mais lenta do que a conta, mas a perda real é menor do que isso."}
          ]
        }
      ],
      "note": "Medido por fornecedores (Spheron e Koyeb), com o Llama 3.1 8B em batch 1."
    },
    {
      "id": "evidencia-400",
      "label": "Evidência",
      "title": "A GPU entrega cerca de {ratio|c1} vezes menos tokens do que a conta prevê",
      "lead": "As duas pistas correm no mesmo relógio. Em 1 segundo, a pista medida enche só um quadrado e meio.",
      "blocks": [
        {
          "type": "race",
          "duration": 1,
          "square": 100,
          "square_legend": "Cada quadrado vale 100 tokens.",
          "lanes": [
            {"label": "Pela conta do cálculo", "rate": "naive", "color": "orange"},
            {"label": "Medido na GPU", "rate": "measured", "color": "green"}
          ],
          "clock_label": "Relógio",
          "count_format": "tok",
          "clock_format": "s2",
          "animation_ms": 4500,
          "conclusion": "Em 1 segundo, a conta prevê {naive|n} tokens, cerca de {ratio|c1} vezes os {measured|n} que a GPU entrega."
        }
      ],
      "bridge": "A GPU faz as contas depressa. Então onde vai o tempo de um token?"
    },
    {
      "id": "caixas",
      "label": "Interação",
      "type": "sort",
      "title": "Cada número pertence ao modelo, à GPU ou à carga",
      "lead": "Antes de procurar o tempo perdido, separe os números pela origem. Escolha um cartão e depois a caixa dele.",
      "blocks": [
        {
          "type": "sort",
          "tray_label": "Cartões",
          "instruction": "Escolha um cartão primeiro.",
          "box_instruction": "Agora escolha a caixa deste cartão.",
          "boxes": [
            {"id": "modelo", "title": "Modelo", "color": "violet", "hint": "O arquivo do modelo traz este número."},
            {"id": "gpu", "title": "GPU", "color": "gray", "hint": "O hardware faz isto por segundo."},
            {"id": "carga", "title": "Carga", "color": "green", "dashed": true, "hint": "O uso decide este número."}
          ],
          "cards": [
            {"id": "pesos", "value": "{P|bn}", "label": "pesos", "color": "blue", "box": "modelo",
             "why": "O treino fixou os pesos, e eles vêm no arquivo do modelo. Outra GPU roda os mesmos 8,03 bilhões.",
             "mistakes": {"gpu": "A GPU guarda os pesos na memória, mas o modelo decide quantos são. Outra GPU roda os mesmos 8,03 bilhões.",
                       "carga": "O uso muda a cada pedido, mas os pesos são os mesmos em todo pedido."}},
            {"id": "bpp", "value": "2 bytes", "label": "por peso, em BF16", "color": "blue", "box": "modelo",
             "why": "O formato BF16 guarda cada peso em 2 bytes. Então o modelo ocupa {bytes|GB} na memória.",
             "mistakes": {"gpu": "A GPU lê qualquer formato, mas o arquivo do modelo escolhe o formato. Em BF16, cada peso ocupa 2 bytes.",
                       "carga": "O formato vem no arquivo do modelo e não muda com o uso."}},
            {"id": "f", "value": "{F|TFLOPS}", "label": "velocidade de cálculo", "color": "orange", "box": "gpu",
             "why": "Velocidade de cálculo é quantas contas a GPU faz por segundo. A H100 faz 989 trilhões.",
             "mistakes": {"modelo": "O modelo decide quantas contas pede, mas a velocidade de fazer as contas vem do chip.",
                       "carga": "O uso decide quantas contas chegam, mas a velocidade de fazer as contas vem do chip."}},
            {"id": "bw", "value": "{BW|TBs}", "label": "banda da memória", "color": "blue", "box": "gpu",
             "why": "Banda da memória é quantos bytes a GPU lê da memória por segundo. A H100 lê 3,35 trilhões de bytes por segundo.",
             "mistakes": {"modelo": "O modelo decide quantos bytes ocupa, mas a velocidade de leitura vem da memória da GPU.",
                       "carga": "O uso não muda a velocidade da memória. Ela vem do hardware."}},
            {"id": "b", "value": "1", "label": "conversa atendida por vez (batch)", "color": "green", "box": "carga",
             "why": "O batch é quantas conversas a GPU atende juntas. O uso decide esse número, e não o modelo nem a GPU.",
             "mistakes": {"modelo": "O mesmo modelo atende uma conversa ou 64. O uso decide o batch.",
                       "gpu": "A GPU aguenta várias conversas, mas quantas chegam depende do uso."}}
          ],
          "conclusion": "O modelo traz {bytes|GB} de pesos. A GPU lê {BW|TBs} da memória e faz contas a {F|TFLOPS}."
        }
      ],
      "bridge": "O que a GPU faz com esses números para gerar um token?"
    },
    {
      "id": "laco",
      "label": "Evidência",
      "type": "loop",
      "title": "Cada token pede uma passagem pelo modelo, e cada passagem lê os {bytes|GB} de novo",
      "lead": "Para gerar um token, a GPU passa pelas 32 camadas e lê os pesos de cada uma. O token novo entra no texto, e a passagem seguinte lê tudo outra vez.",
      "blocks": [
        {
          "type": "loop",
          "prompt": "A capital da Austrália é",
          "tokens": [" Camberra", ",", " e", " não", " Sydney", ".", " O", " governo", " escolheu", " Camberra", " para", " encerrar", " a", " disputa", " entre", " Sydney", " e", " Melbourne", "."],
          "visible_tokens": 10,
          "layers": 32,
          "dur": 1600,
          "auto": true,
          "text_label": "Texto",
          "memory_label": "Memória: {bytes|GB} de pesos",
          "compute_label": "Cálculo",
          "compute_detail": "{ops|bn0} de contas",
          "passes_label": "Passagens",
          "read": {"label": "Lido nesta passagem", "total": "bytes", "format": "GB"},
          "accumulated": {"label": "Lido desde o primeiro token", "format": "GB"},
          "buttons": {"one": "Gerar o próximo token", "ten": "Gerar 10 tokens"}
        }
      ],
      "bridge": "Em cada passagem, a GPU lê {bytes|GB} de pesos e faz {ops|bn0} de contas. Qual das duas demora mais?"
    },
    {
      "id": "ler-ou-calcular",
      "label": "Previsão",
      "type": "prediction",
      "lock": true,
      "title": "Numa passagem, o que demora mais: ler os pesos ou fazer as contas?",
      "lead": "A leitura depende da banda da memória, e as contas dependem da velocidade de cálculo. Use os quatro números das caixas.",
      "blocks": [
        {
          "type": "choice",
          "boxes": [
            {"title": "Modelo: Llama 3 8B", "color": "violet", "items": [
              {"label": "Pesos em BF16", "value": "{bytes|GB}", "color": "blue"},
              {"label": "Contas por token", "value": "{ops|bn0}", "color": "orange"}
            ]},
            {"title": "GPU: H100", "color": "gray", "items": [
              {"label": "Banda da memória", "value": "{BW|TBs}", "color": "blue"},
              {"label": "Velocidade de cálculo", "value": "{F|TFLOPS}", "color": "orange"}
            ]}
          ],
          "group_label": "O que demora mais",
          "options": [
            {"id": "ler", "label": "Ler os pesos", "correct": true,
             "explanation": "A leitura leva {bytes|GB} ÷ {BW|TBs} = {t_read|ms}. As contas levam {ops|bn0} ÷ {F|TFLOPS} = {t_ops|us}, então a leitura demora cerca de {t_read/t_ops|c1} vezes mais."},
            {"id": "contas", "label": "Fazer as contas",
             "explanation": "Você provavelmente achou que 16 bilhões de contas custam mais do que ler 16 GB. Mas a GPU faz 989 trilhões de contas por segundo e lê só 3,35 trilhões de bytes por segundo."},
            {"id": "igual", "label": "As duas levam o mesmo tempo",
             "explanation": "Você viu dois números parecidos, 16 bilhões de contas e 16 bilhões de bytes. Mas a GPU faz contas cerca de {F/BW|c1} vezes mais rápido do que lê bytes."}
          ]
        }
      ]
    },
    {
      "id": "virada",
      "label": "Virada",
      "title": "A GPU passa {wait|pct} da passagem esperando a memória",
      "lead": "O token leva o tempo da mais lenta das duas contas, porque a GPU lê e calcula ao mesmo tempo. Arraste a lupa para achar a barra das contas.",
      "blocks": [
        {
          "type": "lab",
          "bars": [
            {"label": "Ler os pesos", "color": "blue", "value": "t_read", "calc": "{bytes|GB} ÷ {BW|TBs} = {t_read|ms}"},
            {"label": "Fazer as contas", "color": "orange", "value": "t_ops", "calc": "{ops|bn0} de contas ÷ {F|TFLOPS} = {t_ops|us}"}
          ],
          "bar_scale": "t_read",
          "highlight": {"label": "decide o tempo"},
          "axis_label": "a barra inteira vale {__scale|time}",
          "magnifier": {"min": 1, "max": 250, "initial": 1, "label": "Lupa", "format": "x0"},
          "readouts": [
            {"label": "Teto de tokens por segundo", "calc": "1 ÷ {t_read|ms} = {ceiling|n} tokens/s", "color": "green", "strong": true},
            {"label": "Medido por fornecedores", "calc": "{meas_low|n} a {meas_high|n} tokens/s", "color": "green"},
            {"label": "Cálculo parado, esperando a memória", "calc": "1 − {t_ops|us} ÷ {t_read|ms} = {wait|pct}", "color": "orange"}
          ]
        }
      ],
      "bridge": "Suponha uma GPU que calcula 2 vezes mais rápido. O token sairia mais rápido?",
      "note": "A conta supõe que a GPU lê e calcula ao mesmo tempo. Os valores medidos vêm de páginas de fornecedores."
    },
    {
      "id": "dobro-calculo",
      "label": "Previsão",
      "type": "prediction",
      "lock": true,
      "title": "Com o dobro da velocidade de cálculo, quantos tokens por segundo?",
      "lead": "Suponha uma GPU com {2*F|TFLOPS} de velocidade de cálculo e a mesma banda da memória da H100. O modelo continua o mesmo.",
      "blocks": [
        {
          "type": "choice",
          "boxes": [
            {"title": "Modelo: Llama 3 8B", "color": "violet", "items": [
              {"label": "Pesos em BF16", "value": "{bytes|GB}", "color": "blue"},
              {"label": "Contas por token", "value": "{ops|bn0}", "color": "orange"}
            ]},
            {"title": "GPU hipotética", "color": "gray", "items": [
              {"label": "Banda da memória", "value": "{BW|TBs}", "color": "blue"},
              {"label": "Velocidade de cálculo", "value": "{2*F|TFLOPS}", "color": "orange"}
            ]}
          ],
          "group_label": "Tokens por segundo",
          "options": [
            {"id": "igual", "label": "{ceiling|n}", "unit": "tokens/s", "correct": true,
             "explanation": "A leitura continua {bytes|GB} ÷ {BW|TBs} = {t_read|ms}. As contas caem de {t_ops|us} para {t_ops/2|us}, mas a leitura ainda é a mais lenta, então o teto fica em {ceiling|n} tokens/s."},
            {"id": "dobro", "label": "{2*round(ceiling)|n}", "unit": "tokens/s",
             "explanation": "Você dobrou o teto junto com a velocidade de cálculo. Mas o teto vem da leitura, {t_read|ms}, e a banda da memória não mudou."},
            {"id": "ingenua", "label": "{2*naive|c2}", "unit": "tokens/s",
             "explanation": "Você dobrou a conta do cálculo, {naive|c1} tokens/s. Essa conta ignora a leitura dos pesos, e a cena anterior mostrou que a leitura decide."}
          ]
        }
      ]
    },
    {
      "id": "laboratorio",
      "label": "Laboratório",
      "title": "O token leva o tempo da mais lenta das duas contas",
      "lead": "Mude a GPU e o formato dos pesos, e veja qual barra decide o tempo do token.",
      "blocks": [
        {
          "type": "lab",
          "vars": {"f": "F", "bw": "BW", "b": "bpp"},
          "groups": [
            {"title": "Modelo", "color": "violet", "controls": [
              {"var": "b", "type": "buttons", "label": "Formato dos pesos", "format": "bpp", "color": "blue",
               "options": [{"label": "BF16", "value": 2}, {"label": "INT8", "value": 1}, {"label": "INT4", "value": 0.5}]}
            ]},
            {"title": "GPU", "color": "gray", "controls": [
              {"var": "f", "type": "slider", "label": "Velocidade de cálculo", "min": "F/4", "max": "F*4", "scale": "log", "format": "TFLOPS", "color": "orange"},
              {"var": "bw", "type": "slider", "label": "Banda da memória", "min": 1e12, "max": 8e12, "scale": "log", "format": "TBs", "color": "blue"}
            ]}
          ],
          "presets": [
            {"label": "H100 em BF16", "values": {"f": "F", "bw": "BW", "b": "bpp"}},
            {"label": "2× velocidade de cálculo", "values": {"f": "2*F", "bw": "BW", "b": "bpp"}},
            {"label": "Pesos em INT4", "values": {"f": "F", "bw": "BW", "b": "0.5"}}
          ],
          "bars": [
            {"label": "Ler os pesos", "color": "blue", "value": "P*b/bw", "calc": "{P*b|GB} ÷ {bw|TBs} = {P*b/bw|time}"},
            {"label": "Fazer as contas", "color": "orange", "value": "cpp*P/f", "calc": "{cpp*P|bn0} de contas ÷ {f|TFLOPS} = {cpp*P/f|time}"}
          ],
          "bar_scale": "0.006",
          "highlight": {"label": "decide o tempo"},
          "axis_label": "a barra inteira vale {__scale|time}",
          "readouts": [
            {"label": "Tokens por segundo (e a razão contra a H100 em BF16)", "calc": "1 ÷ {max(P*b/bw, cpp*P/f)|time} = {1/max(P*b/bw, cpp*P/f)|n} tokens/s ({(1/max(P*b/bw, cpp*P/f))/ceiling|x1})", "color": "green", "strong": true}
          ]
        }
      ],
      "bridge": "A leitura de {bytes|GB} serve um token. E se a mesma leitura servisse 64 tokens?"
    },
    {
      "id": "batch",
      "label": "Laboratório",
      "type": "lab",
      "title": "Até a virada, mais batch não aumenta o tempo da passagem",
      "lead": "Com batch B, uma passagem gera B tokens, um para cada conversa. A leitura dos pesos não muda, mas as contas crescem com B.",
      "blocks": [
        {
          "type": "lab",
          "vars": {"B": "64"},
          "enter": {"from": {"B": "1"}},
          "groups": [
            {"title": "Carga", "color": "green", "dashed": true, "controls": [
              {"var": "B", "type": "slider", "label": "Batch (tokens por passagem)", "min": 1, "max": 1024, "scale": "log", "integer": true, "format": "n", "color": "green"}
            ]}
          ],
          "presets": [
            {"label": "Batch 1", "values": {"B": "1"}},
            {"label": "Batch 64", "values": {"B": "64"}},
            {"label": "Batch 1.024", "values": {"B": "1024"}}
          ],
          "bars": [
            {"label": "Ler os pesos", "color": "blue", "value": "t_read", "calc": "{bytes|GB} ÷ {BW|TBs} = {t_read|ms}"},
            {"label": "Fazer as contas", "color": "orange", "value": "B*t_ops", "calc": "{B|n} × {t_ops|us} = {B*t_ops|time}"}
          ],
          "highlight": {"label": "decide o tempo"},
          "axis_label": "a barra inteira vale {__scale|time}",
          "readouts": [
            {"label": "Tokens por segundo, somando as conversas (e a razão contra o batch 1)", "calc": "{B|n} ÷ {max(t_read, B*t_ops)|time} = {B/max(t_read, B*t_ops)|c3} tokens/s ({(B/max(t_read, B*t_ops))/ceiling|x0})", "color": "green", "strong": true}
          ],
          "curve": {
            "x": "B", "xmin": 1, "xmax": 1024, "ymin": 100, "ymax": 100000,
            "y": "B/max(t_read, B*t_ops)",
            "x_format": "n", "y_format": "n",
            "x_ticks": [1, 4, 16, 64, 256, 1024],
            "x_label": "batch", "y_label": "tokens/s",
            "color": "green",
            "regions": [
              {"from": 1, "to": "crossover", "color": "blue", "label": "a memória limita"},
              {"from": "crossover", "to": 1024, "color": "orange", "label": "as contas limitam", "side": "right"}
            ],
            "marks": [{"x": "crossover", "label": "virada: {crossover|n}"}],
            "points": [{"x": "B", "label": "{B/max(t_read, B*t_ops)|c3} tokens/s", "color": "green"}]
          }
        }
      ],
      "bridge": "Por que a virada fica perto de {crossover|n}?",
      "note": "A curva é o modelo teórico, sem KV cache. A curva medida fica abaixo dela."
    },
    {
      "id": "formula",
      "label": "Resolução",
      "type": "derivation",
      "title": "A intensidade aritmética é a comparação das barras, escrita em contas por byte",
      "lead": "A legenda mostra de onde vem cada símbolo. Os passos reescrevem, um por vez, a comparação que você viu nas barras.",
      "blocks": [
        {
          "type": "derivation",
          "legend": [
            {"title": "Modelo", "color": "violet", "items": [
              {"symbol": "P", "label": "pesos", "value": "{P|bn}", "color": "violet"},
              {"symbol": "b", "label": "bytes por peso", "value": "2 em BF16", "color": "blue"},
              {"symbol": "c", "label": "contas por peso", "value": "2", "color": "orange"}
            ]},
            {"title": "GPU: H100", "color": "gray", "items": [
              {"symbol": "F", "label": "velocidade de cálculo", "value": "{F|TFLOPS}", "color": "orange"},
              {"symbol": "BW", "label": "banda da memória", "value": "{BW|TBs}", "color": "blue"}
            ]},
            {"title": "Carga", "color": "green", "dashed": true, "items": [
              {"symbol": "B", "label": "batch", "value": "tokens por passagem", "color": "green"}
            ]}
          ],
          "steps": [
            {"formula": "tempo das contas = [c]·[P]·[B] ÷ [F]",
             "note": "Esta é a barra laranja. Em batch 64, 2 × 8,03 bilhões × 64 ÷ 989 TFLOPS = {cpp*P*64/F|ms}."},
            {"formula": "tempo da leitura = [b]·[P] ÷ [BW]",
             "note": "Esta é a barra azul. Ela dá {bytes|GB} ÷ {BW|TBs} = {t_read|ms} com qualquer batch."},
            {"formula": "as contas limitam quando [c]·[P]·[B] ÷ [F] > [b]·[P] ÷ [BW]",
             "note": "A desigualdade faz a pergunta das barras: qual das duas é a mais lenta?"},
            {"formula": "([c]·[P]·[B]) ÷ ([b]·[P]) > [F] ÷ [BW]",
             "note": "A conta passa F para a direita e b·P para a esquerda. O lado esquerdo agora conta contas por byte lido, e esse número se chama intensidade aritmética."},
            {"formula": "intensidade = (2·[P]·[B]) ÷ (2·[P]) = [B]",
             "note": "Em BF16, c e b valem 2, então os pesos se cancelam. No decode, a intensidade é o próprio batch."},
            {"formula": "virada = [F] ÷ [BW] = {crossover|n} contas por byte",
             "note": "Na H100, {F|TFLOPS} ÷ {BW|TBs} = {crossover|n}. Então um batch acima de {crossover|n} deixa as contas mais lentas do que a leitura."}
          ],
          "button": "Mostrar o próximo passo",
          "button_done": "Você viu os seis passos"
        }
      ],
      "bridge": "Com esta fórmula, você acha a virada de outra GPU?"
    },
    {
      "id": "verificacao",
      "label": "Verificação",
      "type": "prediction",
      "lock": true,
      "title": "Na A100, a partir de qual batch as contas passam a limitar?",
      "lead": "A A100 é outra GPU, com velocidade de cálculo de {FA|TFLOPS} e banda da memória de {BWA|GBs}. O modelo continua o Llama 3 8B em BF16.",
      "blocks": [
        {
          "type": "choice",
          "boxes": [
            {"title": "Modelo: Llama 3 8B", "color": "violet", "items": [
              {"label": "Bytes por peso", "value": "2", "color": "blue"},
              {"label": "Contas por peso", "value": "2", "color": "orange"}
            ]},
            {"title": "GPU: A100", "color": "gray", "items": [
              {"label": "Velocidade de cálculo", "value": "{FA|TFLOPS}", "color": "orange"},
              {"label": "Banda da memória", "value": "{BWA|GBs}", "color": "blue"}
            ]}
          ],
          "group_label": "Batch",
          "options": [
            {"id": "64", "label": "64", "unit": "tokens por passagem",
             "explanation": "Você usou o batch das cenas anteriores. Em batch 64, a A100 ainda espera a memória, porque 64 fica abaixo de {crossoverA|n}."},
            {"id": "153", "label": "{crossoverA|n}", "unit": "tokens por passagem", "correct": true,
             "explanation": "A virada é a velocidade de cálculo dividida pela banda da memória: {FA|TFLOPS} ÷ {BWA|GBs} = {crossoverA|n} contas por byte. Em BF16, a intensidade é o batch, então as contas limitam acima de {crossoverA|n}."},
            {"id": "295", "label": "{crossover|n}", "unit": "tokens por passagem",
             "explanation": "Você usou a virada da H100. A A100 tem outra razão entre velocidade de cálculo e banda da memória, e a virada muda com essa razão."},
            {"id": "1024", "label": "1.024", "unit": "tokens por passagem",
             "explanation": "Você talvez pensou que uma GPU mais lenta precisa de mais batch. Mas a A100 calcula {F/FA|x1} mais devagar e lê só {BW/BWA|x1} mais devagar, então a virada cai."}
          ]
        }
      ],
      "note": "A Koyeb mediu {meas_a100|n} tokens/s na A100 em batch 1. A conta dá um teto de {BWA/bytes|n} tokens/s."
    },
    {
      "id": "gancho-fase-2",
      "label": "Próxima fase",
      "type": "hook",
      "title": "Por que o primeiro token custa diferente dos outros?",
      "lead": "Antes do primeiro token, a GPU processa os {prompt|n} tokens do prompt numa passagem só. Coloque essa passagem na curva e escreva o seu palpite.",
      "blocks": [
        {
          "type": "lab",
          "vars": {"B": "1"},
          "presets": [
            {"label": "Passagem de um token da resposta", "values": {"B": "1"}},
            {"label": "Passagem do prompt inteiro", "values": {"B": "prompt"}}
          ],
          "curve": {
            "x": "B", "xmin": 1, "xmax": 4096, "ymin": 100, "ymax": 100000,
            "y": "B/max(t_read, B*t_ops)",
            "x_format": "n", "y_format": "n",
            "x_ticks": [1, 16, 256, 4096],
            "x_label": "tokens na passagem",
            "color": "green",
            "regions": [
              {"from": 1, "to": "crossover", "color": "blue", "label": "a memória limita"},
              {"from": "crossover", "to": 4096, "color": "orange", "label": "as contas limitam", "side": "right"}
            ],
            "marks": [{"x": "crossover", "label": "virada: {crossover|n}"}],
            "points": [{"x": "B", "label": "{B|n} tokens", "color": "green"}]
          }
        },
        {
          "type": "guess",
          "label": "Seu palpite para a fase 2",
          "placeholder": "O primeiro token custa diferente porque...",
          "button": "Gravar o palpite",
          "saved": "A página gravou o palpite. A fase 2 começa por ele."
        }
      ]
    }
  ]
};
