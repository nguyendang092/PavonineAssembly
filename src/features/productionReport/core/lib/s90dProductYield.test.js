import { describe, expect, it } from "vitest";

const TEST_BOARD_SPECS = [
  { id: "product-a", label: "PRODUCT-A", productCode: "PRODUCT-A" },
  { id: "product-b", label: "PRODUCT-B", productCode: "PRODUCT-B" },
  { id: "product-c", label: "PRODUCT-C", productCode: "PRODUCT-C" },
];

import { buildProductCodeYieldItems } from "./s90dProductYield";



describe("buildProductCodeYieldItems", () => {

  const processDetails = [

    {

      process: "ASSEMBLY",

      boardRows: [

        {

          productCode: "PRODUCT-A",

          totalQty: 100,

          okQty: 95,

          yieldPct: 95,

        },

        {

          productCode: "PRODUCT-B",

          totalQty: 80,

          okQty: 72,

          yieldPct: 90,

        },

        {

          productCode: "PRODUCT-C",

          totalQty: 0,

          okQty: 0,

          yieldPct: 0,

        },

      ],

    },

  ];



  it("returns invalid yield when the product chain is incomplete", () => {

    const items = buildProductCodeYieldItems(processDetails, {

      boardSpecs: TEST_BOARD_SPECS,

      processes: ["PRESS", "MC", "HAIRLINE", "ANODIZING", "ASSEMBLY"],

      requireFullProcessChain: true,

    });



    expect(items).toHaveLength(3);

    expect(items[0]).toMatchObject({

      productCode: "PRODUCT-A",

      yieldPct: null,

      cumulativeYieldPct: null,

      isValid: false,

      hasData: true,

    });

    expect(items[1]).toMatchObject({

      productCode: "PRODUCT-B",

      yieldPct: null,

      isValid: false,

    });

    expect(items[2]).toMatchObject({

      productCode: "PRODUCT-C",

      yieldPct: null,

      isValid: false,

      hasData: false,

    });

  });



  it("computes cumulative yield when every process has data", () => {

    const multiProcessDetails = [

      {

        process: "PRESS",

        boardRows: [

          { productCode: "PRODUCT-A", totalQty: 100, okQty: 95, yieldPct: 95 },

          { productCode: "PRODUCT-B", totalQty: 0, okQty: 0, yieldPct: 0 },

        ],

      },

      {

        process: "MC",

        boardRows: [

          { productCode: "PRODUCT-A", totalQty: 95, okQty: 90, yieldPct: 94.7 },

          { productCode: "PRODUCT-B", totalQty: 0, okQty: 0, yieldPct: 0 },

        ],

      },

      {

        process: "HAIRLINE",

        boardRows: [

          { productCode: "PRODUCT-A", totalQty: 90, okQty: 85, yieldPct: 94.4 },

          { productCode: "PRODUCT-B", totalQty: 0, okQty: 0, yieldPct: 0 },

        ],

      },

      {

        process: "ANODIZING",

        boardRows: [

          { productCode: "PRODUCT-A", totalQty: 85, okQty: 82, yieldPct: 96.5 },

          { productCode: "PRODUCT-B", totalQty: 0, okQty: 0, yieldPct: 0 },

        ],

      },

      {

        process: "ASSEMBLY",

        boardRows: [

          { productCode: "PRODUCT-A", totalQty: 82, okQty: 74, yieldPct: 90.2 },

          { productCode: "PRODUCT-B", totalQty: 0, okQty: 0, yieldPct: 0 },

        ],

      },

    ];



    const items = buildProductCodeYieldItems(multiProcessDetails, {

      boardSpecs: TEST_BOARD_SPECS,

      processes: ["PRESS", "MC", "HAIRLINE", "ANODIZING", "ASSEMBLY"],

      requireFullProcessChain: true,

    });



    const productA = items.find((item) => item.productCode === "PRODUCT-A");

    expect(productA?.isValid).toBe(true);

    expect(productA?.yieldPct).toBeCloseTo(80.9, 1);

    expect(productA?.cumulativeYieldPct).toBeCloseTo(80.9, 1);

  });



  it("returns invalid yield when MC is zero even if assembly has data", () => {

    const details = [

      {

        process: "PRESS",

        boardRows: [

          { productCode: "PRODUCT-A", totalQty: 100, okQty: 95, yieldPct: 95 },

        ],

      },

      {

        process: "MC",

        boardRows: [

          { productCode: "PRODUCT-A", totalQty: 0, okQty: 0, yieldPct: null },

        ],

      },

      {

        process: "HAIRLINE",

        boardRows: [

          { productCode: "PRODUCT-A", totalQty: 0, okQty: 0, yieldPct: null },

        ],

      },

      {

        process: "ANODIZING",

        boardRows: [

          { productCode: "PRODUCT-A", totalQty: 0, okQty: 0, yieldPct: null },

        ],

      },

      {

        process: "ASSEMBLY",

        boardRows: [

          { productCode: "PRODUCT-A", totalQty: 90, okQty: 81, yieldPct: 90 },

        ],

      },

    ];



    const items = buildProductCodeYieldItems(details, {

      boardSpecs: TEST_BOARD_SPECS,

      processes: ["PRESS", "MC", "HAIRLINE", "ANODIZING", "ASSEMBLY"],

      requireFullProcessChain: true,

    });



    const productA = items.find((item) => item.productCode === "PRODUCT-A");

    expect(productA?.yieldPct).toBeNull();

    expect(productA?.isValid).toBe(false);

  });



  it("returns empty when fewer than two board specs", () => {

    expect(

      buildProductCodeYieldItems(processDetails, {

        boardSpecs: [{ productCode: "PRODUCT-A" }],

      }),

    ).toEqual([]);

  });



  it("returns empty for S90D sub-code chart yields", () => {
    const s90dDetails = [
      {
        process: "ASSEMBLY",
        boardRows: [
          {
            codeSlot: "D",
            productCode: "S90D INZI",
            totalQty: 100,
            okQty: 91,
            yieldPct: 93.1,
          },
          {
            codeSlot: "E",
            productCode: "S90D MXC",
            totalQty: 100,
            okQty: 73,
            yieldPct: 91.8,
          },
        ],
      },
    ];

    expect(
      buildProductCodeYieldItems(s90dDetails, {
        usesProductSubCodes: true,
        boardSpecs: [
          { productCode: "S90D INZI", label: "S90D INZI" },
          { productCode: "S90D MXC", label: "S90D MXC" },
        ],
        processes: ["PRESS", "HAIRLINE", "ANODIZING", "ASSEMBLY"],
      }),
    ).toEqual([]);
  });

});


