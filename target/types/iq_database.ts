/**
 * Program IDL in camelCase format in order to be used in JS/TS.
 *
 * Note that this is only a type helper and is not the actual IDL. The original
 * IDL can be found at `target/idl/iq_database.json`.
 */
export type IqDatabase = {
  "address": "7Vk5JJDxUBAaaAkpYQpWYCZNz4SVPm3mJFSxrBzTQuAX",
  "metadata": {
    "name": "iqDatabase",
    "version": "0.1.0",
    "spec": "0.1.0",
    "description": "Created with Anchor"
  },
  "instructions": [
    {
      "name": "createTable",
      "discriminator": [
        214,
        142,
        131,
        250,
        242,
        83,
        135,
        185
      ],
      "accounts": [
        {
          "name": "root",
          "writable": true,
          "pda": {
            "seeds": [
              {
                "kind": "const",
                "value": [
                  105,
                  113,
                  100,
                  98,
                  45,
                  114,
                  111,
                  111,
                  116
                ]
              },
              {
                "kind": "const",
                "value": [
                  96,
                  131,
                  22,
                  152,
                  63,
                  80,
                  151,
                  20,
                  81,
                  195,
                  185,
                  153,
                  131,
                  182,
                  220,
                  30,
                  206,
                  37,
                  57,
                  59,
                  133,
                  61,
                  1,
                  98,
                  182,
                  21,
                  30,
                  155,
                  67,
                  108,
                  237,
                  80
                ]
              },
              {
                "kind": "account",
                "path": "signer"
              }
            ]
          }
        },
        {
          "name": "signer",
          "writable": true,
          "signer": true
        },
        {
          "name": "table",
          "writable": true,
          "pda": {
            "seeds": [
              {
                "kind": "const",
                "value": [
                  105,
                  113,
                  100,
                  98,
                  45,
                  116,
                  97,
                  98,
                  108,
                  101
                ]
              },
              {
                "kind": "const",
                "value": [
                  96,
                  131,
                  22,
                  152,
                  63,
                  80,
                  151,
                  20,
                  81,
                  195,
                  185,
                  153,
                  131,
                  182,
                  220,
                  30,
                  206,
                  37,
                  57,
                  59,
                  133,
                  61,
                  1,
                  98,
                  182,
                  21,
                  30,
                  155,
                  67,
                  108,
                  237,
                  80
                ]
              },
              {
                "kind": "account",
                "path": "root"
              },
              {
                "kind": "arg",
                "path": "tableName"
              }
            ]
          }
        },
        {
          "name": "instructionTable",
          "writable": true,
          "pda": {
            "seeds": [
              {
                "kind": "const",
                "value": [
                  105,
                  113,
                  100,
                  98,
                  45,
                  116,
                  97,
                  98,
                  108,
                  101
                ]
              },
              {
                "kind": "const",
                "value": [
                  96,
                  131,
                  22,
                  152,
                  63,
                  80,
                  151,
                  20,
                  81,
                  195,
                  185,
                  153,
                  131,
                  182,
                  220,
                  30,
                  206,
                  37,
                  57,
                  59,
                  133,
                  61,
                  1,
                  98,
                  182,
                  21,
                  30,
                  155,
                  67,
                  108,
                  237,
                  80
                ]
              },
              {
                "kind": "account",
                "path": "root"
              },
              {
                "kind": "arg",
                "path": "tableName"
              },
              {
                "kind": "const",
                "value": [
                  105,
                  110,
                  115,
                  116,
                  114,
                  117,
                  99,
                  116,
                  105,
                  111,
                  110
                ]
              }
            ]
          }
        },
        {
          "name": "systemProgram",
          "address": "11111111111111111111111111111111"
        }
      ],
      "args": [
        {
          "name": "tableName",
          "type": "bytes"
        },
        {
          "name": "columnNames",
          "type": {
            "vec": "bytes"
          }
        }
      ]
    },
    {
      "name": "databaseInstruction",
      "discriminator": [
        114,
        238,
        192,
        171,
        84,
        105,
        124,
        12
      ],
      "accounts": [
        {
          "name": "root",
          "pda": {
            "seeds": [
              {
                "kind": "const",
                "value": [
                  105,
                  113,
                  100,
                  98,
                  45,
                  114,
                  111,
                  111,
                  116
                ]
              },
              {
                "kind": "const",
                "value": [
                  96,
                  131,
                  22,
                  152,
                  63,
                  80,
                  151,
                  20,
                  81,
                  195,
                  185,
                  153,
                  131,
                  182,
                  220,
                  30,
                  206,
                  37,
                  57,
                  59,
                  133,
                  61,
                  1,
                  98,
                  182,
                  21,
                  30,
                  155,
                  67,
                  108,
                  237,
                  80
                ]
              },
              {
                "kind": "account",
                "path": "signer"
              }
            ]
          }
        },
        {
          "name": "instructionTable",
          "pda": {
            "seeds": [
              {
                "kind": "const",
                "value": [
                  105,
                  113,
                  100,
                  98,
                  45,
                  116,
                  97,
                  98,
                  108,
                  101
                ]
              },
              {
                "kind": "const",
                "value": [
                  96,
                  131,
                  22,
                  152,
                  63,
                  80,
                  151,
                  20,
                  81,
                  195,
                  185,
                  153,
                  131,
                  182,
                  220,
                  30,
                  206,
                  37,
                  57,
                  59,
                  133,
                  61,
                  1,
                  98,
                  182,
                  21,
                  30,
                  155,
                  67,
                  108,
                  237,
                  80
                ]
              },
              {
                "kind": "account",
                "path": "root"
              },
              {
                "kind": "arg",
                "path": "tableName"
              },
              {
                "kind": "const",
                "value": [
                  105,
                  110,
                  115,
                  116,
                  114,
                  117,
                  99,
                  116,
                  105,
                  111,
                  110
                ]
              }
            ]
          }
        },
        {
          "name": "txRef",
          "writable": true,
          "pda": {
            "seeds": [
              {
                "kind": "const",
                "value": [
                  105,
                  113,
                  100,
                  98,
                  45,
                  116,
                  120,
                  114,
                  101,
                  102
                ]
              },
              {
                "kind": "const",
                "value": [
                  96,
                  131,
                  22,
                  152,
                  63,
                  80,
                  151,
                  20,
                  81,
                  195,
                  185,
                  153,
                  131,
                  182,
                  220,
                  30,
                  206,
                  37,
                  57,
                  59,
                  133,
                  61,
                  1,
                  98,
                  182,
                  21,
                  30,
                  155,
                  67,
                  108,
                  237,
                  80
                ]
              },
              {
                "kind": "account",
                "path": "signer"
              }
            ]
          }
        },
        {
          "name": "targetTxRef",
          "writable": true,
          "pda": {
            "seeds": [
              {
                "kind": "const",
                "value": [
                  105,
                  113,
                  100,
                  98,
                  45,
                  116,
                  120,
                  114,
                  101,
                  102
                ]
              },
              {
                "kind": "const",
                "value": [
                  96,
                  131,
                  22,
                  152,
                  63,
                  80,
                  151,
                  20,
                  81,
                  195,
                  185,
                  153,
                  131,
                  182,
                  220,
                  30,
                  206,
                  37,
                  57,
                  59,
                  133,
                  61,
                  1,
                  98,
                  182,
                  21,
                  30,
                  155,
                  67,
                  108,
                  237,
                  80
                ]
              },
              {
                "kind": "account",
                "path": "signer"
              },
              {
                "kind": "const",
                "value": [
                  116,
                  97,
                  114,
                  103,
                  101,
                  116
                ]
              }
            ]
          }
        },
        {
          "name": "signer",
          "signer": true
        }
      ],
      "args": [
        {
          "name": "tableName",
          "type": "bytes"
        },
        {
          "name": "mode",
          "type": {
            "defined": {
              "name": "editMode"
            }
          }
        },
        {
          "name": "targetTx",
          "type": "bytes"
        },
        {
          "name": "contentJsonTx",
          "type": "bytes"
        }
      ]
    },
    {
      "name": "initializeRoot",
      "discriminator": [
        215,
        103,
        206,
        228,
        186,
        88,
        211,
        28
      ],
      "accounts": [
        {
          "name": "root",
          "writable": true,
          "pda": {
            "seeds": [
              {
                "kind": "const",
                "value": [
                  105,
                  113,
                  100,
                  98,
                  45,
                  114,
                  111,
                  111,
                  116
                ]
              },
              {
                "kind": "const",
                "value": [
                  96,
                  131,
                  22,
                  152,
                  63,
                  80,
                  151,
                  20,
                  81,
                  195,
                  185,
                  153,
                  131,
                  182,
                  220,
                  30,
                  206,
                  37,
                  57,
                  59,
                  133,
                  61,
                  1,
                  98,
                  182,
                  21,
                  30,
                  155,
                  67,
                  108,
                  237,
                  80
                ]
              },
              {
                "kind": "account",
                "path": "signer"
              }
            ]
          }
        },
        {
          "name": "txRef",
          "writable": true,
          "pda": {
            "seeds": [
              {
                "kind": "const",
                "value": [
                  105,
                  113,
                  100,
                  98,
                  45,
                  116,
                  120,
                  114,
                  101,
                  102
                ]
              },
              {
                "kind": "const",
                "value": [
                  96,
                  131,
                  22,
                  152,
                  63,
                  80,
                  151,
                  20,
                  81,
                  195,
                  185,
                  153,
                  131,
                  182,
                  220,
                  30,
                  206,
                  37,
                  57,
                  59,
                  133,
                  61,
                  1,
                  98,
                  182,
                  21,
                  30,
                  155,
                  67,
                  108,
                  237,
                  80
                ]
              },
              {
                "kind": "account",
                "path": "signer"
              }
            ]
          }
        },
        {
          "name": "targetTxRef",
          "writable": true,
          "pda": {
            "seeds": [
              {
                "kind": "const",
                "value": [
                  105,
                  113,
                  100,
                  98,
                  45,
                  116,
                  120,
                  114,
                  101,
                  102
                ]
              },
              {
                "kind": "const",
                "value": [
                  96,
                  131,
                  22,
                  152,
                  63,
                  80,
                  151,
                  20,
                  81,
                  195,
                  185,
                  153,
                  131,
                  182,
                  220,
                  30,
                  206,
                  37,
                  57,
                  59,
                  133,
                  61,
                  1,
                  98,
                  182,
                  21,
                  30,
                  155,
                  67,
                  108,
                  237,
                  80
                ]
              },
              {
                "kind": "account",
                "path": "signer"
              },
              {
                "kind": "const",
                "value": [
                  116,
                  97,
                  114,
                  103,
                  101,
                  116
                ]
              }
            ]
          }
        },
        {
          "name": "signer",
          "writable": true,
          "signer": true
        },
        {
          "name": "systemProgram",
          "address": "11111111111111111111111111111111"
        }
      ],
      "args": []
    },
    {
      "name": "writeData",
      "discriminator": [
        211,
        152,
        195,
        131,
        83,
        179,
        248,
        77
      ],
      "accounts": [
        {
          "name": "root",
          "pda": {
            "seeds": [
              {
                "kind": "const",
                "value": [
                  105,
                  113,
                  100,
                  98,
                  45,
                  114,
                  111,
                  111,
                  116
                ]
              },
              {
                "kind": "const",
                "value": [
                  96,
                  131,
                  22,
                  152,
                  63,
                  80,
                  151,
                  20,
                  81,
                  195,
                  185,
                  153,
                  131,
                  182,
                  220,
                  30,
                  206,
                  37,
                  57,
                  59,
                  133,
                  61,
                  1,
                  98,
                  182,
                  21,
                  30,
                  155,
                  67,
                  108,
                  237,
                  80
                ]
              },
              {
                "kind": "account",
                "path": "signer"
              }
            ]
          }
        },
        {
          "name": "table",
          "pda": {
            "seeds": [
              {
                "kind": "const",
                "value": [
                  105,
                  113,
                  100,
                  98,
                  45,
                  116,
                  97,
                  98,
                  108,
                  101
                ]
              },
              {
                "kind": "const",
                "value": [
                  96,
                  131,
                  22,
                  152,
                  63,
                  80,
                  151,
                  20,
                  81,
                  195,
                  185,
                  153,
                  131,
                  182,
                  220,
                  30,
                  206,
                  37,
                  57,
                  59,
                  133,
                  61,
                  1,
                  98,
                  182,
                  21,
                  30,
                  155,
                  67,
                  108,
                  237,
                  80
                ]
              },
              {
                "kind": "account",
                "path": "root"
              },
              {
                "kind": "arg",
                "path": "tableName"
              }
            ]
          }
        },
        {
          "name": "txRef",
          "writable": true,
          "pda": {
            "seeds": [
              {
                "kind": "const",
                "value": [
                  105,
                  113,
                  100,
                  98,
                  45,
                  116,
                  120,
                  114,
                  101,
                  102
                ]
              },
              {
                "kind": "const",
                "value": [
                  96,
                  131,
                  22,
                  152,
                  63,
                  80,
                  151,
                  20,
                  81,
                  195,
                  185,
                  153,
                  131,
                  182,
                  220,
                  30,
                  206,
                  37,
                  57,
                  59,
                  133,
                  61,
                  1,
                  98,
                  182,
                  21,
                  30,
                  155,
                  67,
                  108,
                  237,
                  80
                ]
              },
              {
                "kind": "account",
                "path": "signer"
              }
            ]
          }
        },
        {
          "name": "signer",
          "signer": true
        }
      ],
      "args": [
        {
          "name": "tableName",
          "type": "bytes"
        },
        {
          "name": "rowJsonTx",
          "type": "bytes"
        }
      ]
    }
  ],
  "accounts": [
    {
      "name": "instructionTable",
      "discriminator": [
        97,
        60,
        187,
        146,
        76,
        184,
        212,
        245
      ]
    },
    {
      "name": "root",
      "discriminator": [
        46,
        159,
        131,
        37,
        245,
        84,
        5,
        9
      ]
    },
    {
      "name": "table",
      "discriminator": [
        34,
        100,
        138,
        97,
        236,
        129,
        230,
        112
      ]
    },
    {
      "name": "txRef",
      "discriminator": [
        111,
        198,
        216,
        33,
        153,
        111,
        184,
        56
      ]
    }
  ],
  "errors": [
    {
      "code": 6000,
      "name": "emptyName",
      "msg": "Name cannot be empty"
    },
    {
      "code": 6001,
      "name": "emptyColumns",
      "msg": "At least one column is required"
    },
    {
      "code": 6002,
      "name": "invalidUtf8",
      "msg": "UTF-8 invalid"
    },
    {
      "code": 6003,
      "name": "tableExists",
      "msg": "Table already exists"
    },
    {
      "code": 6004,
      "name": "needsRealloc",
      "msg": "Reallocation needed; not performed"
    },
    {
      "code": 6005,
      "name": "schemaMismatch",
      "msg": "Row schema mismatch"
    },
    {
      "code": 6006,
      "name": "txTooLong",
      "msg": "Tx id too long"
    },
    {
      "code": 6007,
      "name": "overflow",
      "msg": "overflow"
    }
  ],
  "types": [
    {
      "name": "editMode",
      "type": {
        "kind": "enum",
        "variants": [
          {
            "name": "update"
          },
          {
            "name": "delete"
          }
        ]
      }
    },
    {
      "name": "instructionTable",
      "type": {
        "kind": "struct",
        "fields": [
          {
            "name": "bump",
            "type": "u8"
          }
        ]
      }
    },
    {
      "name": "root",
      "type": {
        "kind": "struct",
        "fields": [
          {
            "name": "creator",
            "type": "pubkey"
          },
          {
            "name": "tableNames",
            "type": {
              "vec": "bytes"
            }
          }
        ]
      }
    },
    {
      "name": "table",
      "type": {
        "kind": "struct",
        "fields": [
          {
            "name": "columnNames",
            "type": {
              "vec": "bytes"
            }
          }
        ]
      }
    },
    {
      "name": "txRef",
      "type": {
        "kind": "struct",
        "fields": [
          {
            "name": "seq",
            "type": "u64"
          },
          {
            "name": "lastTx",
            "type": "bytes"
          },
          {
            "name": "rolling",
            "type": {
              "array": [
                "u8",
                32
              ]
            }
          }
        ]
      }
    }
  ]
};
